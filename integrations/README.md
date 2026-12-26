# Read-only MCP tools

Use the optional local connector with an MCP client that supports stdio. The public site shows the same decision payload under **View evidence**, but it does not expose a network MCP endpoint.

Use Node.js 24 and a Python 3.12 virtual environment. From the repository root run

~~~sh
python -m pip install -r integrations/requirements.txt
python integrations/test_mcp.py
~~~

The test starts the server, performs the MCP handshake, lists tools, checks identical asset IDs across three venues, reads the shift and checks an invalid input. It does not need a language model subscription.

Add a local server to your client with the absolute path to your Python interpreter and the absolute path to the script. An example for clients that use an `mcpServers` object follows.

~~~json
{
  "mcpServers": {
    "shiftline": {
      "command": "/absolute/path/to/.venv/bin/python",
      "args": ["/absolute/path/to/shiftline/integrations/shiftline_mcp.py"]
    }
  }
}
~~~

Ensure the client can find Node on its PATH. With no `SHIFT_DB` setting, the tools read the original synthetic fixture. To inspect the local service instead, set `SHIFT_DB` to the absolute path of its existing SQLite file in the MCP server environment. The bridge opens the file read-only. The public browser’s IndexedDB is separate.

| Tool | Example request |
| --- | --- |
| `preview_report` | At venue dub on K-04, the printer is jammed again. Is there a candidate ticket? |
| `summarise_shift` | List the outstanding ticket IDs and team assignments for venue cor. |

Available venues are `dub`, `cor` and `gal`. A preview returns its model version, first choice, model score, policy decision and candidate ID. The summary returns at most 30 active tickets and no staff narratives. There is no approve, write, close or reset tool. Clients may send prompts and results to their own model providers. Keep all examples fictional.
