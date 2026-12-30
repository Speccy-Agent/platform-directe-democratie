// De basis-URL van de ComMotie-API.
//
// Dit staat in een eigen bestand, omdat de auth-client en de API-client
// elkaar anders zouden importeren: een kringloop maakt de modulevolgorde
// onvoorspelbaar en de pagina blijft dan wit.

export const API_BASE = (import.meta.env.VITE_COMOTIE_API as string) || "/api";

// De eigen functies van de API staan onder /api/<naam>. API_BASE is zelf
// al "/api" (of een absolute basis die daarop eindigt), dus de routes
// hieronder zijn alleen het stuk achter /api. Zo ontstaat geen dubbele
// /api/api/... in de URL.
export const API_FUNCTIONS_BASE = API_BASE.endsWith("/api")
  ? API_BASE
  : `${API_BASE.replace(/\/$/, "")}/api`;
