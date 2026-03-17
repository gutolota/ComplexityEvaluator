#include <stdio.h>
#include <stdlib.h>

typedef struct Matrix_t{
	int w;
	int h;
	int** mat;
} Matrix;

Matrix* matInit(int w, int h){
	Matrix* mat = (void*)malloc(sizeof(Matrix));
	mat->w = w;
	mat->h = h;
	mat->mat = (void*)malloc(sizeof(int*)*w);
	for (int i = 0; i < w; i++){
		mat->mat[i] = (void*)malloc(sizeof(int)*h);
		for(int j = 0; j < h; j++){
			mat->mat[i][j] = 0;
		}
	}
	return mat;
}

void matFill(Matrix* m, int data[]){
	for (int i = 0; i < m->w; i++){
		for(int j = 0; j < m->h; j++){
			m->mat[i][j] = data[(i*m->h)+j];
		}
	}
}

void matFree(Matrix* m){
	for (int i = 0; i < m->w; i++){
		free(m->mat[i]);
	}
	free(m->mat);
}

Matrix* matMul(Matrix* mat1, Matrix* mat2){
	if (mat1->h != mat2->w) return NULL;

	Matrix* res = matInit(mat1->w, mat2->h);
	for (int i = 0; i < res->w; i++){
		for(int j = 0; j < res->h; j++){
			for(int k = 0; k < mat1->h; k++){
				res->mat[i][j] += mat1->mat[i][k]*mat2->mat[k][j];
			}
		}
	}
	return res;
}

int main(int argc, char* argv[]){
    if (argc < 2) return 1;

    int n = atoi(argv[1]); // Converte string para inteiro

    Matrix* m1 = matInit(n, n);
    Matrix* m2 = matInit(n, n);

    Matrix* mres = matMul(m1, m2);

    matFree(m1);
    matFree(m2);
    matFree(mres);

    return 0;
}
