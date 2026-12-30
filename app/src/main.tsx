import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { queryClient } from './lib/queryClient'
import './index.css'

// De server levert bij een motiepagina de motiegegevens al mee. Die gaan
// in de query-cache, zodat de eerste render meteen de echte inhoud toont
// in plaats van een laadskelet.
declare global {
  interface Window {
    __COMOTIE_SSR__?: { key: unknown[]; data: unknown }
  }
}

const ssr = typeof window !== 'undefined' ? window.__COMOTIE_SSR__ : undefined
if (ssr?.key && ssr.data) {
  queryClient.setQueryData(ssr.key as readonly unknown[], ssr.data)
}

createRoot(document.getElementById("root")!).render(<App />);
