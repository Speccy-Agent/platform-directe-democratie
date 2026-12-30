import { QueryClient } from "@tanstack/react-query";

/**
 * De query-cache van de app.
 *
 * Dit staat in een eigen bestand, zodat main.tsx de cache al kan vullen
 * voordat de eerste render begint. De server levert bij een motiepagina
 * al de motiegegevens mee (window.__COMOTIE_SSR__); die gaan hierin, zodat
 * de pagina niet eerst leeg springt voordat de API antwoord geeft.
 */
export const queryClient = new QueryClient();
