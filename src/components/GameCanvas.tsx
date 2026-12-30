import { useEffect, useRef, type MutableRefObject } from 'react';
import { SoundEngine } from '../game/audio';
import { WinkelpfadScene, type SceneCallbacks } from '../game/scene';

interface GameCanvasProps {
  soundRef: MutableRefObject<SoundEngine>;
  sceneRef: MutableRefObject<WinkelpfadScene | null>;
  callbacksRef: MutableRefObject<SceneCallbacks>;
}

/**
 * Isolated WebGL canvas mount wrapper.
 * Initializes WinkelpfadScene exactly once so React UI updates never reset WebGL state.
 */
export function GameCanvas({ soundRef, sceneRef, callbacksRef }: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const instance = new WinkelpfadScene(el, soundRef.current, {
      onHudUpdate: (snap) => callbacksRef.current.onHudUpdate(snap),
      onLevelComplete: (data) => callbacksRef.current.onLevelComplete(data),
      onWebGLContextLost: () => callbacksRef.current.onWebGLContextLost?.(),
      onWebGLContextRestored: () => callbacksRef.current.onWebGLContextRestored?.(),
    });
    sceneRef.current = instance;

    return () => {
      instance.dispose();
      sceneRef.current = null;
    };
  }, [soundRef, sceneRef, callbacksRef]);

  return <div ref={mountRef} className="w-full h-full relative" />;
}
