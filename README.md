# @gu5/neoprom

neoprom is a modern TypeScript-first client library for [Prometheus](https://prometheus.io/), inspired by [prom-client](https://github.com/siimon/prom-client/).

(heavy work-in-progress!)

## Comparison

|                          | prom-client | @gu5/neoprom |
| ------------------------ | :---------: | :----------: |
| Fully tested             |     ✅      |      ❌      |
| TypeScript-first[^1]     |     ❌      |      ✅      |
| Decorators/Wrappers[^2]  |     ❌      |      ✅      |
| Standard runtime metrics |     ✅      |      ⏳      |
| Worker/Cluster Support   |     ✅      |      ❌      |
| Push Gateway             |     ✅      |      ✅      |
| Exemplars                |     ✅      |      ❌      |
| **Metric Types**         |
| Counter                  |     ✅      |      ✅      |
| Gauge                    |     ✅      |      ✅      |
| Histogram                |     ✅      |      ✅      |
| Summary                  |     ✅      |      ✅      |
| Info                     |     ❌      |      ✅      |
| StateSet                 |     ❌      |      ✅      |
| GaugeHistogram           |     ❌      |      ❌      |

[^1]: The entire library is written in TypeScript. Effort has been put in to make the types as accurate and strict as possible.
[^2]: This refers to the `time` and `trackInProgress` methods. They can be used both to wrap functions, as well as ES7 class method decorators. See their docs for more.

<!--## Example Usage-->

<!-- TODO -->

## Web Framework Integrations/Middleware

Integrations are provided for [Hono](https://hono.dev), [Express](https://expressjs.com), and [Fastify](https://fastify.dev), which provide http-related metrics on `/metrics`.

```ts
import { Hono } from "hono";
import { prometheus } from "@gu5/neoprom/hono";

const app = new Hono();
app.use(prometheus());
```
```ts
import express from "express";
import { prometheus } from "@gu5/neoprom/express";

const app = express();
app.use(prometheus());
```
```ts
import Fastify from "fastify";
import { prometheus } from "@gu5/neoprom/fastify";

const fastify = Fastify();
fastify.register(prometheus());
```
Middleware can also take a custom metrics path, as well as a registry:

```ts
import { Hono } from "hono";
import { Counter, globalRegistry } from "@gu5/neoprom";
import { prometheus } from "@gu5/neoprom/hono";

const counter = new Counter({
	name: "example_counter",
	help: "example",
	labelNames: ["ex1", "ex2"],
});
globalRegistry.register(counter);
counter.inc();
counter.withLabels({ ex1: "labelvalue" }).inc();

const app = new Hono();
// /internal/metrics now exposes example_counter alongside http_requests_total and http_request_duration_seconds
app.use(
	prometheus({
		registry: globalRegistry,
		metricsPath: "/internal/metrics",
	}),
);
```

## Histograms vs Summaries

Histograms and Summaries appear similar at first glance, but have very different use cases.

Histograms must have buckets defined up-front, so you must have a general idea of what
the values you're going to track look like (0.0001? 10,000?). Once ingested in a Prometheus server, they are then very flexible to work with.

On the other hand, Summaries can calculate your buckets for you based on percentiles (a reasonable set is provided as the `PERCENTILES` export). Summaries can also track values for the lifetime of the process (default behavior), or over a sliding time window. This lets you answer specific complex questions like "what's the average latency of the worst 1% of requests in the last 10 minutes", but once the data is ingested in a Prometheus server, it's more difficult to work with (aggregate over time, etc).

Further reading: https://prometheus.io/docs/practices/histograms/

## Todos / Ideas

- Docs
  - Add TSDoc comments for everything
  - Standalone documentation site with more details (?)
- Integration testing [with NixOS](https://nix.dev/tutorials/nixos/integration-testing-using-virtual-machines.html)
- Metric aggregation
  - sum, average etc like how prom-client does it
  - 'preserve' format that outputs multiple observations per metric (OpenMetrics-only)
- See comparison chart above
- Compare naming and data model to [prometheus docs](https://prometheus.io/docs/instrumenting/writing_clientlibs/), consider aliases, etc
- ...
