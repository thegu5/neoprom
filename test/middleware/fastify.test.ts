import assert from "node:assert/strict";
import { describe, it, type TestContext } from "node:test";
import Fastify from "fastify";
import { prometheus } from "../../src/middleware/fastify.ts";

function createApp(t: TestContext) {
	const app = Fastify();
	t.after(() => app.close());
	return app;
}

describe("Fastify middleware", () => {
	it("collects counts and durations using route templates and groups unmatched routes", async (t) => {
		const app = createApp(t);
		app.register(prometheus);
		app.get("/users/:id", async () => "Hello!");
		app.get("/failure", async () => {
			throw new Error("Failure");
		});
		app.setErrorHandler((error, _req, res) => res.code(503).send(error));

		assert.equal((await app.inject("/users/123?ignored=true")).statusCode, 200);
		assert.equal((await app.inject("/users/456")).statusCode, 200);
		assert.equal((await app.inject("/failure")).statusCode, 503);
		assert.equal((await app.inject("/missing-one")).statusCode, 404);
		assert.equal((await app.inject("/missing-two")).statusCode, 404);

		const { body } = await app.inject("/metrics");
		const labels = 'method="GET",route="/users/:id",status="200",ok="true"';
		assert.ok(body.includes(`http_requests_total{${labels}} 2\n`));
		assert.ok(
			body.includes(`http_request_duration_seconds_count{${labels}} 2\n`),
		);
		assert.ok(
			body.includes(
				'http_requests_total{method="GET",route="/failure",status="503",ok="false"} 1\n',
			),
		);
		assert.ok(
			body.includes(
				'http_requests_total{method="GET",route="*",status="404",ok="false"} 2\n',
			),
		);
		assert.ok(!body.includes("/users/123"));
	});

	it("does not change a reply sent before the timing hook runs", async (t) => {
		const app = createApp(t);
		app.addHook("onRequest", async (req, res) => {
			if (req.url === "/blocked") return res.code(401).send("Blocked");
		});
		app.register(prometheus);
		app.get("/blocked", async () => "Unreachable");

		const res = await app.inject("/blocked");
		assert.equal(res.statusCode, 401);
		assert.equal(res.body, "Blocked");
		assert.ok(
			!(await app.inject("/metrics")).body.includes('route="/blocked"'),
		);
	});

	it("records the final status once when an onSend hook changes or rejects a response", async (t) => {
		const app = createApp(t);
		app.register(prometheus);
		app.get(
			"/late-status",
			{
				onSend: async (_req, res, payload) => {
					res.code(418);
					return payload;
				},
			},
			async () => "Hello!",
		);
		app.get(
			"/late-error",
			{
				onSend: async (_req, res, payload) => {
					if (res.statusCode === 200) throw new Error("Late failure");
					return payload;
				},
			},
			async () => "Hello!",
		);

		assert.equal((await app.inject("/late-status")).statusCode, 418);
		assert.equal((await app.inject("/late-error")).statusCode, 500);
		const { body } = await app.inject("/metrics");
		const counts = body
			.split("\n")
			.filter((line) => line.startsWith("http_requests_total{"));
		assert.deepEqual(counts.sort(), [
			'http_requests_total{method="GET",route="/late-error",status="500",ok="false"} 1',
			'http_requests_total{method="GET",route="/late-status",status="418",ok="false"} 1',
		]);
	});
});
