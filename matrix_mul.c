#include <stdio.h>
#include <stdlib.h>
#include <time.h>

typedef struct {
    int w;
    int h;
    double** mat;
} Matrix;

Matrix* matInit(int w, int h) {
    Matrix* m = (Matrix*)malloc(sizeof(Matrix));
    m->w = w;
    m->h = h;
    m->mat = (double**)malloc(sizeof(double*) * w);
    for (int i = 0; i < w; i++) {
        m->mat[i] = (double*)malloc(sizeof(double) * h);
        for (int j = 0; j < h; j++) {
            m->mat[i][j] = (double)rand() / RAND_MAX;
        }
    }
    return m;
}

void matFree(Matrix* m) {
    for (int i = 0; i < m->w; i++) free(m->mat[i]);
    free(m->mat);
    free(m);
}

void matMul(Matrix* a, Matrix* b, Matrix* res) {
    for (int i = 0; i < a->w; i++) {
        for (int j = 0; j < b->h; j++) {
            res->mat[i][j] = 0;
            for (int k = 0; k < a->h; k++) {
                res->mat[i][j] += a->mat[i][k] * b->mat[k][j];
            }
        }
    }
}

int main() {
    int n;
    srand(time(NULL));

    // O programa agora fica em loop esperando entrada via stdin
    while (scanf("%d", &n) != EOF) {
        if (n <= 0) continue;

        Matrix* a = matInit(n, n);
        Matrix* b = matInit(n, n);
        Matrix* res = matInit(n, n);

        struct timespec start, end;
        clock_gettime(CLOCK_MONOTONIC, &start);
        matMul(a, b, res);
        clock_gettime(CLOCK_MONOTONIC, &end);

        double time_taken = (end.tv_sec - start.tv_sec) + (end.tv_nsec - start.tv_nsec) / 1e9;
        
        // Saída imediata para o Python
        printf("%d,%f\n", n, time_taken);
        fflush(stdout); 

        matFree(a);
        matFree(b);
        matFree(res);
    }

    return 0;
}
