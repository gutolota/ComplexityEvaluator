from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import subprocess
import pydantic
from typing import List, Optional
from contextlib import asynccontextmanager
import os

class ContainerManager:
    def __init__(self):
        self.process = None
        self.image_name = "matrix-benchmark" # Default fall-back if needed

    def start(self):
        cmd = [
            "docker", "run", "-i", "--rm",
            "--cpus", "1.0",
            "--memory", "4g",
            self.image_name
        ]
        self.process = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1
        )

    def stop(self):
        if self.process:
            self.process.terminate()
            self.process.wait()
            self.process = None

    def query(self, n: int) -> Optional[float]:
        if not self.process or self.process.poll() is not None:
            self.start()

        try:
            self.process.stdin.write(f"{n}\n")
            self.process.stdin.flush()
            line = self.process.stdout.readline()
            if not line:
                return None
            
            # format should be: n,time
            parts = line.strip().split(',')
            if len(parts) != 2:
                return None
            
            return float(parts[1])
        except Exception:
            return None

container_manager = ContainerManager()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Try to start default if exists, else wait for user upload
    try:
        container_manager.start()
    except Exception:
        pass
    yield
    container_manager.stop()

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class BenchmarkRequest(pydantic.BaseModel):
    min_n: int
    max_n: int
    step: int

class CodeSubmitRequest(pydantic.BaseModel):
    code: str

class DataPoint(pydantic.BaseModel):
    n: int
    measured_time: float

@app.post("/compile")
async def compile_code(req: CodeSubmitRequest):
    # 1. Salvar o código do usuário
    with open("user_code.c", "w") as f:
        f.write(req.code)

    # 2. Criar um Dockerfile temporário para compilação
    dockerfile_content = """FROM gcc:latest
WORKDIR /app
COPY user_code.c .
RUN gcc -O2 user_code.c -o algo -lm
ENTRYPOINT ["./algo"]
"""
    with open("Dockerfile.runner", "w") as f:
        f.write(dockerfile_content)

    # 3. Compilar a imagem Docker
    build_cmd = ["docker", "build", "-t", "custom-algo", "-f", "Dockerfile.runner", "."]
    process = subprocess.run(build_cmd, capture_output=True, text=True)

    if process.returncode != 0:
        raise HTTPException(status_code=400, detail=f"Compilation Failed:\n{process.stderr}\n{process.stdout}")

    # 4. Trocar a imagem no gerenciador
    container_manager.stop()
    container_manager.image_name = "custom-algo"
    container_manager.start()

    # 5. Validação: Testar com n=1 para ver se retorna no formato esperado
    test_result = container_manager.query(1)
    if test_result is None:
        container_manager.stop()
        raise HTTPException(
            status_code=400, 
            detail="Runtime Error: The program compiled but did not output '1,time' when fed '1'. Check your scanf and printf format."
        )

    return {"status": "success", "message": "Code compiled and validated successfully. Container is ready."}

@app.post("/benchmark", response_model=List[DataPoint])
async def run_benchmark(req: BenchmarkRequest):
    results = []
    sizes = list(range(req.min_n, req.max_n + 1, req.step))
    
    for n in sizes:
        t_measured = container_manager.query(n)
        if t_measured is not None:
            results.append(DataPoint(n=n, measured_time=t_measured))
        else:
            # Container might have crashed (e.g. Segfault on high N)
            raise HTTPException(status_code=500, detail=f"Container crashed or failed to respond at N={n}.")
            
    return results

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
