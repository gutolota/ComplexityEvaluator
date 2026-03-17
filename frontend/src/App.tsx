import { useState, useMemo } from 'react';
import axios from 'axios';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import { 
  Zap, 
  Settings, 
  Activity, 
  Cpu,
  Check,
  TrendingUp,
  Scale,
  TerminalSquare,
  AlertTriangle,
  Maximize2,
  Minimize2,
  Code2,
  Play
} from 'lucide-react';
import Editor from '@monaco-editor/react';

interface RawDataPoint {
  n: number;
  measured_time: number;
}

type ComplexityType = 'n' | 'n_log_n' | 'n2' | 'n3';

const COMPLEXITIES: Record<ComplexityType, { label: string; fn: (n: number) => number }> = {
  n: { label: 'O(n)', fn: (n) => n },
  n_log_n: { label: 'O(n log n)', fn: (n) => n * Math.log2(n || 1) },
  n2: { label: 'O(n²)', fn: (n) => n * n },
  n3: { label: 'O(n³)', fn: (n) => n * n * n },
};

const PRESETS = {
  linear: {
    name: 'Linear O(n)',
    complexity: 'n' as ComplexityType,
    code: `#include <stdio.h>\n#include <stdlib.h>\n#include <time.h>\n\nvoid execute_algorithm(int n) {\n    volatile int dummy = 0;\n    for (int i = 0; i < n * 10000; i++) {\n        dummy += i;\n    }\n}\n\nint main() {\n    int n;\n    while (scanf("%d", &n) != EOF) {\n        if (n <= 0) continue;\n        struct timespec start, end;\n        clock_gettime(CLOCK_MONOTONIC, &start);\n        execute_algorithm(n);\n        clock_gettime(CLOCK_MONOTONIC, &end);\n        double time_taken = (end.tv_sec - start.tv_sec) + (end.tv_nsec - start.tv_nsec) / 1e9;\n        printf("%d,%f\\n", n, time_taken);\n        fflush(stdout);\n    }\n    return 0;\n}`
  },
  quadratic: {
    name: 'Quadratic O(n²)',
    complexity: 'n2' as ComplexityType,
    code: `#include <stdio.h>\n#include <stdlib.h>\n#include <time.h>\n\nvoid execute_algorithm(int n) {\n    volatile int dummy = 0;\n    for (int i = 0; i < n; i++) {\n        for (int j = 0; j < n; j++) {\n            dummy += i * j;\n        }\n    }\n}\n\nint main() {\n    int n;\n    while (scanf("%d", &n) != EOF) {\n        if (n <= 0) continue;\n        struct timespec start, end;\n        clock_gettime(CLOCK_MONOTONIC, &start);\n        execute_algorithm(n);\n        clock_gettime(CLOCK_MONOTONIC, &end);\n        double time_taken = (end.tv_sec - start.tv_sec) + (end.tv_nsec - start.tv_nsec) / 1e9;\n        printf("%d,%f\\n", n, time_taken);\n        fflush(stdout);\n    }\n    return 0;\n}`
  },
  cubic: {
    name: 'Matrix Mult O(n³)',
    complexity: 'n3' as ComplexityType,
    code: `#include <stdio.h>\n#include <stdlib.h>\n#include <time.h>\n\ntypedef struct { int w, h; double** mat; } Matrix;\n\nMatrix* matInit(int w, int h) {\n    Matrix* m = (Matrix*)malloc(sizeof(Matrix));\n    m->w = w; m->h = h;\n    m->mat = (double**)malloc(sizeof(double*) * w);\n    for (int i = 0; i < w; i++) {\n        m->mat[i] = (double*)malloc(sizeof(double) * h);\n        for (int j = 0; j < h; j++) m->mat[i][j] = (double)rand() / RAND_MAX;\n    }\n    return m;\n}\n\nvoid matFree(Matrix* m) {\n    for (int i = 0; i < m->w; i++) free(m->mat[i]);\n    free(m->mat); free(m);\n}\n\nvoid execute_algorithm(int n) {\n    Matrix* a = matInit(n, n); Matrix* b = matInit(n, n); Matrix* res = matInit(n, n);\n    for (int i = 0; i < a->w; i++) {\n        for (int j = 0; j < b->h; j++) {\n            res->mat[i][j] = 0;\n            for (int k = 0; k < a->h; k++) res->mat[i][j] += a->mat[i][k] * b->mat[k][j];\n        }\n    }\n    matFree(a); matFree(b); matFree(res);\n}\n\nint main() {\n    int n; srand(time(NULL));\n    while (scanf("%d", &n) != EOF) {\n        if (n <= 0) continue;\n        struct timespec start, end;\n        clock_gettime(CLOCK_MONOTONIC, &start);\n        execute_algorithm(n);\n        clock_gettime(CLOCK_MONOTONIC, &end);\n        double time_taken = (end.tv_sec - start.tv_sec) + (end.tv_nsec - start.tv_nsec) / 1e9;\n        printf("%d,%f\\n", n, time_taken);\n        fflush(stdout);\n    }\n    return 0;\n}`
  }
};

const calculateCorrelation = (x: number[], y: number[]) => {
  const n = x.length;
  if (n < 2) return 0;
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((a, b, i) => a + b * y[i], 0);
  const sumX2 = x.reduce((a, b) => a + b * b, 0);
  const sumY2 = y.reduce((a, b) => a + b * b, 0);
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  return den === 0 ? 0 : num / den;
};

function App() {
  const [minN, setMinN] = useState(100);
  const [maxN, setMaxN] = useState(1000);
  const [step, setStep] = useState(100);
  const [rawData, setRawData] = useState<RawDataPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [code, setCode] = useState(PRESETS.quadratic.code);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [compileLog, setCompileLog] = useState<string | null>(null);
  const [compileStatus, setCompileStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const [selectedComplexity, setSelectedComplexity] = useState<ComplexityType>('n2');
  const [showAnalysisMode, setShowAnalysisMode] = useState(false);

  const loadPreset = (presetKey: keyof typeof PRESETS) => {
    setCode(PRESETS[presetKey].code);
    setSelectedComplexity(PRESETS[presetKey].complexity);
    setCompileStatus('idle');
    setCompileLog(null);
  };

  const compileCode = async () => {
    setCompiling(true);
    setCompileLog(null);
    setCompileStatus('idle');
    try {
      await axios.post('http://localhost:8000/compile', { code });
      setCompileStatus('success');
      setCompileLog('READY // Compilation Successful');
      setRawData([]); 
    } catch (err: any) {
      setCompileStatus('error');
      setCompileLog(err.response?.data?.detail || 'Unknown compilation error');
    } finally {
      setCompiling(false);
    }
  };

  const runBenchmark = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post('http://localhost:8000/benchmark', {
        min_n: minN,
        max_n: maxN,
        step: step,
      });
      setRawData(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Benchmark failed.');
    } finally {
      setLoading(false);
    }
  };

  const processedData = useMemo(() => {
    if (rawData.length === 0) return [];
    const lastPoint = rawData[rawData.length - 1];
    const theoreticalLast = COMPLEXITIES[selectedComplexity].fn(lastPoint.n);
    const k = theoreticalLast > 0 ? lastPoint.measured_time / theoreticalLast : 0;
    return rawData.map(p => {
      const theoreticalVal = COMPLEXITIES[selectedComplexity].fn(p.n) * k;
      const ratio = theoreticalVal > 0 ? p.measured_time / theoreticalVal : 0;
      return {
        n: p.n,
        measured: showAnalysisMode ? ratio : p.measured_time,
        theoretical: showAnalysisMode ? 1.0 : theoreticalVal,
        raw_time: p.measured_time,
      };
    });
  }, [rawData, selectedComplexity, showAnalysisMode]);

  const correlation = useMemo(() => {
    if (rawData.length < 2) return 0;
    const x = rawData.map(p => COMPLEXITIES[selectedComplexity].fn(p.n));
    const y = rawData.map(p => p.measured_time);
    return calculateCorrelation(x, y);
  }, [rawData, selectedComplexity]);

  return (
    <div className="min-h-screen bg-[oklch(98%_0_0)] text-[oklch(20%_0_0)] font-sans relative overflow-x-hidden">
      <div className={`fixed top-0 left-0 h-1.5 w-full z-[101] transition-all duration-1000 ${loading || compiling ? 'bg-[oklch(60%_0.2_45)] animate-pulse' : 'bg-[oklch(90%_0_0)]'}`} />

      {/* Main Layout */}
      <main className={`max-w-[1500px] mx-auto p-6 md:p-10 transition-opacity duration-300 ${isFullscreen ? 'opacity-0' : 'opacity-100'}`}>
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12 border-b border-[oklch(85%_0_0)] pb-8">
          <div>
            <div className="flex items-center gap-2 text-[oklch(50%_0_0)] font-mono text-sm tracking-widest uppercase mb-3">
              <TrendingUp size={14} className="text-[oklch(60%_0.2_45)]" />
              Advanced Complexity Analysis Lab
            </div>
            <h1 className="text-6xl font-black tracking-tighter uppercase italic leading-none">
              Lab<span className="text-[oklch(60%_0.2_45)]">.01</span>
            </h1>
          </div>
          <div className="flex gap-4 font-mono text-[10px] uppercase text-[oklch(50%_0_0)]">
            <div className="border border-[oklch(85%_0_0)] px-3 py-1 flex items-center gap-2">
              <Cpu size={12} /> 1.0 CPU
            </div>
            <div className="border border-[oklch(85%_0_0)] px-3 py-1 flex items-center gap-2 text-[oklch(60%_0.2_45)] font-bold">
              <Activity size={12} /> {compileStatus === 'success' ? 'Ready' : 'Pending'}
            </div>
          </div>
        </header>

        <div className="grid grid-cols-12 gap-10">
          {/* Sidebar Area */}
          <aside className="col-span-12 lg:col-span-5 space-y-10">
            <div className="space-y-4 bg-white p-6 border border-[oklch(85%_0_0)] shadow-[8px_8px_0_oklch(95%_0_0)] relative">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xs font-bold uppercase tracking-widest text-[oklch(40%_0_0)] flex items-center gap-2">
                  <TerminalSquare size={14} /> Algorithm Editor
                </h2>
                <div className="flex items-center gap-3">
                  <select 
                    onChange={(e) => loadPreset(e.target.value as keyof typeof PRESETS)}
                    className="bg-[oklch(95%_0_0)] border border-[oklch(85%_0_0)] text-[10px] font-mono p-1.5 uppercase outline-none focus:border-[oklch(60%_0.2_45)] cursor-pointer"
                  >
                    <option value="quadratic">Quadratic O(n²)</option>
                    <option value="linear">Linear O(n)</option>
                    <option value="cubic">Matrix O(n³)</option>
                  </select>
                  <button onClick={() => setIsFullscreen(true)} className="hover:text-[oklch(60%_0.2_45)] p-1 transition-colors">
                    <Maximize2 size={14} />
                  </button>
                </div>
              </div>
              
              <div className="h-[300px] border border-[oklch(90%_0_0)] overflow-hidden">
                <Editor
                  height="100%"
                  defaultLanguage="c"
                  theme="vs-dark"
                  value={code}
                  onChange={(val) => setCode(val || '')}
                  options={{ minimap: { enabled: false }, fontSize: 13, fontFamily: 'JetBrains Mono', automaticLayout: true }}
                />
              </div>
              
              <button
                onClick={compileCode}
                disabled={compiling}
                className="w-full bg-black text-white py-3.5 font-bold uppercase tracking-widest text-xs transition-all hover:bg-[oklch(60%_0.2_45)] disabled:bg-[oklch(80%_0_0)] flex justify-center items-center gap-2"
              >
                {compiling ? <Activity size={16} className="animate-spin" /> : <Play size={16} />}
                {compiling ? 'Building...' : 'Build & Inject'}
              </button>

              {compileLog && (
                <div className={`p-4 border text-[10px] font-mono overflow-x-auto max-h-48 ${compileStatus === 'success' ? 'border-green-300 bg-green-50 text-green-800' : 'border-red-300 bg-red-50 text-red-900'}`}>
                  <div className="font-bold mb-2 uppercase border-b border-current pb-1">GCC Output</div>
                  <pre className="whitespace-pre-wrap">{compileLog}</pre>
                </div>
              )}
            </div>

            <div className="bg-white p-6 border border-[oklch(85%_0_0)] shadow-[8px_8px_0_oklch(95%_0_0)] space-y-6">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[oklch(40%_0_0)] flex items-center gap-2">
                <Settings size={14} /> Range
              </h2>
              <div className="grid grid-cols-3 gap-6">
                {[ { label: 'Min', val: minN, set: setMinN }, { label: 'Max', val: maxN, set: setMaxN }, { label: 'Step', val: step, set: setStep }].map(i => (
                  <div key={i.label}>
                    <label className="block text-[10px] uppercase font-bold text-[oklch(50%_0_0)] mb-2">{i.label}</label>
                    <input type="number" value={i.val} onChange={e => i.set(Number(e.target.value))} className="w-full bg-[oklch(98%_0_0)] border border-[oklch(85%_0_0)] px-3 py-2 font-mono text-sm outline-none" />
                  </div>
                ))}
              </div>
              <button onClick={runBenchmark} disabled={loading || compileStatus !== 'success'} className="w-full bg-[oklch(90%_0_0)] text-black border border-[oklch(80%_0_0)] py-4 font-bold uppercase tracking-widest text-xs hover:bg-black hover:text-white disabled:opacity-50 transition-all">
                {loading ? 'Processing...' : 'Run Benchmark'}
              </button>
              {error && <div className="p-3 bg-red-50 text-red-900 text-[10px] font-mono">{error}</div>}
            </div>
          </aside>

          {/* Visualization Area */}
          <div className="col-span-12 lg:col-span-7 space-y-8">
            <div className="grid grid-cols-3 gap-4 font-mono">
              <div className="bg-white border border-[oklch(85%_0_0)] p-5">
                <span className="text-[9px] font-bold uppercase text-[oklch(50%_0_0)] block mb-2">Correlation</span>
                <span className={`text-2xl font-black ${correlation > 0.99 ? 'text-green-600' : 'text-[oklch(60%_0.2_45)]'}`}>{correlation.toFixed(5)}</span>
              </div>
              <div className="bg-white border border-[oklch(85%_0_0)] p-5">
                <span className="text-[9px] font-bold uppercase text-[oklch(50%_0_0)] block mb-2 tracking-[0.2em]">Model Fit</span>
                <div className="flex flex-col gap-2">
                  {(Object.keys(COMPLEXITIES) as ComplexityType[]).map(key => (
                    <button key={key} onClick={() => setSelectedComplexity(key)} className={`text-left text-[10px] uppercase transition-all ${selectedComplexity === key ? 'text-[oklch(60%_0.2_45)] font-bold' : 'text-gray-400 hover:text-black'}`}>{COMPLEXITIES[key].label}</button>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-[oklch(85%_0_0)] p-5 flex flex-col justify-between">
                <span className="text-[9px] font-bold uppercase text-[oklch(50%_0_0)] block mb-2">Analysis View</span>
                <button onClick={() => setShowAnalysisMode(!showAnalysisMode)} className={`text-[10px] font-bold uppercase py-1 border transition-all ${showAnalysisMode ? 'bg-black text-white' : 'hover:bg-gray-100'}`}>
                  {showAnalysisMode ? 'Ratio Mode' : 'Absolute View'}
                </button>
              </div>
            </div>

            <section className="bg-white border border-[oklch(85%_0_0)] shadow-[20px_20px_0_oklch(95%_0_0)]">
              <div className="p-4 border-b border-[oklch(90%_0_0)] bg-[oklch(98%_0_0)] font-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                <Activity size={14} className="text-[oklch(60%_0.2_45)]" /> Logic Visualization
              </div>
              <div className="h-[600px] w-full p-8">
                {processedData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={processedData}>
                      <defs>
                        <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="oklch(60% 0.2 45)" stopOpacity={0.15}/>
                          <stop offset="95%" stopColor="oklch(60% 0.2 45)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="1 6" stroke="oklch(85% 0 0)" vertical={false} />
                      <XAxis dataKey="n" stroke="oklch(60% 0 0)" fontSize={10} tickLine={false} fontFamily="JetBrains Mono" dy={10} />
                      <YAxis stroke="oklch(60% 0 0)" fontSize={10} tickLine={false} fontFamily="JetBrains Mono" width={60} domain={showAnalysisMode ? [0, 2] : ['auto', 'auto']} tickFormatter={(v) => showAnalysisMode ? `${v.toFixed(1)}x` : `${v.toFixed(4)}s`} />
                      <RechartsTooltip contentStyle={{ backgroundColor: '#000', border: 'none', color: '#fff', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
                      <Area type="monotone" dataKey="measured" stroke="oklch(60% 0.2 45)" strokeWidth={3} fill="url(#lineGrad)" animationDuration={1000} />
                      <Line type="monotone" dataKey="theoretical" stroke="black" strokeWidth={1} strokeDasharray="4 4" dot={false} animationDuration={1000} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center opacity-10 font-mono text-xs uppercase tracking-widest italic"><Zap size={48} className="mb-4" /> Awaiting Signal</div>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Fullscreen Modal Portal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-[200] bg-black flex flex-col font-mono">
          <div className="flex justify-between items-center p-4 border-b border-[oklch(20%_0_0)] text-white">
            <div className="flex items-center gap-3 text-[oklch(60%_0.2_45)] font-bold text-sm tracking-widest uppercase"><Code2 size={20} /> Focus Mode Editor</div>
            <div className="flex items-center gap-6">
              <button onClick={compileCode} disabled={compiling} className="bg-[oklch(60%_0.2_45)] text-white px-6 py-2 font-bold uppercase text-xs hover:bg-[oklch(55%_0.2_45)] transition-all flex items-center gap-2">
                {compiling ? <Activity size={14} className="animate-spin" /> : <Play size={14} />} {compiling ? 'Building...' : 'Inject Logic'}
              </button>
              <button onClick={() => setIsFullscreen(false)} className="p-2 hover:bg-[oklch(20%_0_0)] transition-colors"><Minimize2 size={24} /></button>
            </div>
          </div>
          <div className="flex-1 min-h-0 bg-[#1e1e1e]">
            <Editor height="100%" defaultLanguage="c" theme="vs-dark" value={code} onChange={val => setCode(val || '')} options={{ fontSize: 16, fontFamily: 'JetBrains Mono', automaticLayout: true }} />
          </div>
          {compileLog && (
            <div className={`h-48 overflow-y-auto p-6 border-t font-mono text-xs ${compileStatus === 'success' ? 'bg-[oklch(10%_0_0)] text-green-400 border-[oklch(30%_0_0)]' : 'bg-[oklch(15%_0.05_20)] text-red-400 border-red-900'}`}>
              <div className="font-bold mb-2 uppercase border-b border-current pb-1 flex items-center gap-2">GCC Build Output</div>
              <pre className="whitespace-pre-wrap">{compileLog}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
