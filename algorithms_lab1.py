import subprocess
import time
import matplotlib.pyplot as plt
import numpy as np

def run_benchmark():
    # Configurações
    executable = "./matrix_mul"
    # Compila o código C primeiro
    subprocess.run(["gcc", "matrix_mul.c", "-o", "matrix_mul", "-O2"])
    
    sizes = [10, 50, 100, 200, 300, 400, 500] # Tamanhos de N para testar
    times = []

    print("Iniciando benchmarks...")
    for n in sizes:
        start_time = time.perf_counter()
        
        # Executa o programa C passando n como argumento
        subprocess.run([executable, str(n)])
        
        end_time = time.perf_counter()
        elapsed = end_time - start_time
        times.append(elapsed)
        print(f"N={n} -> {elapsed:.4f}s")

    return sizes, times

def plot_results(sizes, times):
    sizes = np.array(sizes)
    times = np.array(times)

    # Criar curva teórica n^3
    # Normalizamos para que o último ponto coincida com o último tempo medido
    # facilitando a comparação visual da "forma" da curva.
    theoretical_n3 = sizes**3
    theoretical_n3_normalized = theoretical_n3 * (times[-1] / theoretical_n3[-1])

    plt.figure(figsize=(10, 6))
    
    # Plot dos tempos reais
    plt.plot(sizes, times, 'ro-', label='Tempo Medido (C)')
    
    # Plot da curva n³ teórica
    plt.plot(sizes, theoretical_n3_normalized, 'b--', label='Curva Teórica $O(n^3)$')

    plt.title('Análise de Complexidade: Multiplicação de Matrizes')
    plt.xlabel('Tamanho da Matriz (N x N)')
    plt.ylabel('Tempo de Execução (segundos)')
    plt.legend()
    plt.grid(True)
    plt.show()

if __name__ == "__main__":
    sizes, times = run_benchmark()
    plot_results(sizes, times)
