import { createContext, type ReactNode, useContext } from "react";

import { api, type ApiClient } from "./client.js";

const ApiContext = createContext<ApiClient>(api);

/** Gives the tree a client; tests pass an in-memory one. Without a provider the real `api` is used. */
export function ApiClientProvider({
  client,
  children,
}: {
  client: ApiClient;
  children: ReactNode;
}) {
  return <ApiContext.Provider value={client}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiClient {
  return useContext(ApiContext);
}
