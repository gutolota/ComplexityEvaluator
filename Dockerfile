FROM gcc:latest
WORKDIR /app
COPY matrix_mul.c .
RUN gcc -O2 matrix_mul.c -o matrix_mul
ENTRYPOINT ["./matrix_mul"]
