import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const client = new Client({name:"contract-test",version:"1"});
await client.connect(new StdioClientTransport({command:process.execPath,args:["mcp-server/server.js"],env:{}}));
try {
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(t=>t.name).sort(), ["check_health","get_crypto_metadata","get_market_metadata","get_predictions","get_recent_tweets"]);
  for (const t of tools.filter(t => !["check_health","get_crypto_metadata"].includes(t.name)))
    assert.match(t.description, /Data or trial key/);
} finally { await client.close(); }
