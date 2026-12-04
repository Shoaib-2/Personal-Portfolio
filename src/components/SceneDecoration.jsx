import { Component, Suspense, useEffect, useRef, useState } from 'react';

let webGLAvailable;

function supportsWebGL() {
  if (webGLAvailable === undefined) {
    // A browser can expose WebGL APIs even when its GPU or policy blocks contexts.
    try {
      const context = document.createElement('canvas').getContext('webgl2');
      webGLAvailable = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webGLAvailable = false;
    }
  }
  return webGLAvailable;
}

class SceneBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SceneDecoration({ children, className, desktopOnly = false, interactive = false }) {
  const container = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!window.matchMedia || !window.IntersectionObserver) return;
    const motion = '(prefers-reduced-motion: no-preference)';
    const media = window.matchMedia(desktopOnly ? `(min-width: 1024px) and ${motion}` : motion);
    let visible = false;
    const update = () => setEnabled(visible && media.matches && supportsWebGL());
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        visible = true;
        observer.disconnect();
        update();
      }
    });
    observer.observe(container.current);
    media.addEventListener('change', update);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', update);
    };
  }, [desktopOnly]);

  // The CSS surface is also the server-rendered, reduced-motion and GPU-failure view.
  return (
    <div
      ref={container}
      className={className}
      aria-hidden={interactive && enabled ? undefined : true}
    >
      {enabled && (
        <SceneBoundary>
          <Suspense fallback={null}>{children}</Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}
