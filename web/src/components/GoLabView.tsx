import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { GoBenchmarkResult, GoTelemetry } from '../types';

interface GoLabViewProps {
  onBack?: () => void;
}

export function GoLabView({ onBack }: GoLabViewProps) {
  const [telemetry, setTelemetry] = useState<GoTelemetry | null>(null);
  const [bench, setBench] = useState<GoBenchmarkResult | null>(null);
  const [runningBench, setRunningBench] = useState(false);

  const refresh = useCallback(async () => {
    const t = await api.telemetry();
    setTelemetry(t);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleBenchmark = async (iterations: number) => {
    setRunningBench(true);
    try {
      const res = await api.runBenchmark(iterations);
      setBench(res);
      await refresh();
    } finally {
      setRunningBench(false);
    }
  };

  return (
    <div className="golab-view">
      {onBack && (
        <div style={{ marginBottom: 14 }}>
          <button type="button" className="btn btn-quiet" onClick={onBack}>
            Volver a Aprender
          </button>
        </div>
      )}

      <div className="page-header">
        <h1>Motor Node.js en vivo</h1>
        <p>
          Vista técnica secundaria: lógica lingüística, FSRS-4.5, 18 temas de vocabulario (A1–B2), fidelización diaria,
          32 logros y persistencia en MySQL (Hostinger) servidos por Node.js + Express.
        </p>
      </div>

      {telemetry && (
        <>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h2 className="section-heading" style={{ margin: 0 }}>Runtime en este servidor</h2>
              <button type="button" className="btn btn-quiet" onClick={() => void refresh()}>
                Actualizar métricas
              </button>
            </div>
            <div className="metrics-grid">
              <div className="metric-cell">
                <div className="metric-label">Runtime</div>
                <div className="metric-value">{telemetry.goVersion}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Base de datos</div>
                <div className="metric-value" style={{ fontSize: '0.96rem' }}>
                  {telemetry.storageEngine || 'MySQL'}
                  {telemetry.storagePath ? ` · ${telemetry.storagePath}` : ''}
                </div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Latencia media API</div>
                <div className="metric-value">{telemetry.avgLatencyUs} µs</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Memoria Heap activa</div>
                <div className="metric-value">{telemetry.heapAllocKB} KB</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">CPUs disponibles</div>
                <div className="metric-value">{telemetry.numCPU}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Peticiones atendidas</div>
                <div className="metric-value">{telemetry.totalRequests}</div>
              </div>
            </div>
          </div>

          <div className="panel">
            <h2 className="section-heading">Benchmark del motor fonético en Node.js</h2>
            <p style={{ marginTop: 0, color: 'var(--ink-secondary)' }}>
              Compila miles de frases francesas completas con el motor grafema-fonema en vivo.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={runningBench}
                onClick={() => void handleBenchmark(10000)}
              >
                {runningBench ? 'Ejecutando benchmark...' : 'Procesar 10.000 frases'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={runningBench}
                onClick={() => void handleBenchmark(25000)}
              >
                Procesar 25.000 frases
              </button>
            </div>

            {bench && (
              <div className="metrics-grid">
                <div className="metric-cell">
                  <div className="metric-label">Tiempo total</div>
                  <div className="metric-value">{bench.sequentialMs.toFixed(2)} ms</div>
                </div>
                <div className="metric-cell">
                  <div className="metric-label">Frases procesadas</div>
                  <div className="metric-value">{bench.iterations.toLocaleString('es-ES')}</div>
                </div>
                <div className="metric-cell">
                  <div className="metric-label">Palabras analizadas</div>
                  <div className="metric-value">{bench.wordsCompiled.toLocaleString('es-ES')}</div>
                </div>
                <div className="metric-cell">
                  <div className="metric-label">Rendimiento</div>
                  <div className="metric-value">
                    {bench.phrasesPerSecond.toLocaleString('es-ES')} frases/s
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="panel">
            <h2 className="section-heading">Arquitectura del backend</h2>
            <div className="spec-table-wrap">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th>Módulo</th>
                    <th>Responsabilidad</th>
                  </tr>
                </thead>
                <tbody>
                  {telemetry.packages.map((pkg) => (
                    <tr key={pkg.name}>
                      <td>
                        <span className="code-pill">{pkg.name}</span>
                      </td>
                      <td>{pkg.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h2 className="section-heading">Últimas peticiones HTTP medidas en microsegundos</h2>
            <div className="spec-table-wrap">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th>Método</th>
                    <th>Endpoint</th>
                    <th>Estado</th>
                    <th>Duración</th>
                  </tr>
                </thead>
                <tbody>
                  {[...telemetry.recentRequests]
                    .reverse()
                    .slice(0, 12)
                    .map((req, idx) => (
                      <tr key={`${req.timestamp}-${idx}`}>
                        <td>
                          <span className="code-pill">{req.method}</span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
                          {req.path}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{req.status}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>
                          {req.durationUs} µs
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
