import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import {
  DatasetFolder,
  publishedDirectory,
} from "./features/published-dataset/index.js";

const port = Number(process.env.PORT) || 4000;
const dataset = new DatasetFolder(publishedDirectory());

serve(
  {
    fetch: createApp({ dataset }).fetch,
    port,
  },
  (info) => {
    console.log(
      `Server is running on http://localhost:${info.port}, serving ${dataset.directory}`,
    );
  },
);
