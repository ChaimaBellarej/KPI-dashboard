import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeSprint } from '../services/electronApi';
import { buildSprintAiContext } from '../services/sprintAiContext';

const INITIAL_STATE = Object.freeze({ status: 'idle', analysis: null, error: null, generatedAt: null });

function useSprintAiAnalysis(data, context, analysis) {
  const [state, setState] = useState(INITIAL_STATE);
  const requestIdRef = useRef(0);
  const pendingRef = useRef(false);
  const contextKey = `${context.epicId || ''}|${context.sprintIds.join(',')}|${context.scope}`;
  const singleSprintSelected = analysis?.metrics?.selectedSprints?.length === 1;

  useEffect(() => {
    requestIdRef.current += 1;
    pendingRef.current = false;
    setState(INITIAL_STATE);
    return () => {
      requestIdRef.current += 1;
      pendingRef.current = false;
    };
  }, [contextKey, data]);

  const generate = useCallback(async () => {
    if (pendingRef.current) return;
    let payload;
    try {
      payload = buildSprintAiContext(data, context, analysis);
    } catch (error) {
      setState({ status: 'error', analysis: null, generatedAt: null, error: error.message });
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    pendingRef.current = true;
    setState({ status: 'loading', analysis: null, error: null, generatedAt: null });
    try {
      const result = await analyzeSprint(payload);
      if (requestId !== requestIdRef.current) return;
      if (!result?.success || !result.analysis) {
        throw new Error(result?.message || 'L’analyse IA n’a pas pu être générée.');
      }
      setState({ status: 'success', analysis: result.analysis, error: null, generatedAt: result.generatedAt || null });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setState({
        status: 'error',
        analysis: null,
        generatedAt: null,
        error: error?.message || 'Le service d’analyse IA est indisponible.',
      });
    } finally {
      if (requestId === requestIdRef.current) pendingRef.current = false;
    }
  }, [analysis, context, data]);

  return Object.freeze({ ...state, generate, available: Boolean(data && analysis && singleSprintSelected) });
}

export default useSprintAiAnalysis;
