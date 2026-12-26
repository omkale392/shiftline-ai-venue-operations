"""Exercise a real MCP handshake, discovery, both tools, and input rejection over stdio."""
import asyncio
import json
from pathlib import Path
import sys

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    server = StdioServerParameters(
        command=sys.executable,
        args=[str(Path(__file__).with_name("shiftline_mcp.py"))],
        env={"SHIFT_DB": ""},
    )
    async with stdio_client(server) as (reader, writer):
        async with ClientSession(reader, writer) as client:
            await client.initialize()
            tools = (await client.list_tools()).tools
            assert {t.name for t in tools} == {"summarise_shift", "preview_report"}
            assert all(t.annotations.readOnlyHint for t in tools)
            payload = {"venue": "dub", "asset": "K-04", "note": "Ticket printer has jammed again"}
            for venue, expected in (("dub", "SL-1042"), ("cor", "SL-1037"), ("gal", None)):
                answer = await client.call_tool("preview_report", dict(payload, venue=venue))
                assert not answer.isError, answer
                result = json.loads(answer.content[0].text)
                assert result["possibleTicket"] == expected and result["humanApprovalRequired"]
            summary = await client.call_tool("summarise_shift", {"venue": "dub"})
            assert json.loads(summary.content[0].text)["awaitingReview"] == 5
            invalid = await client.call_tool("preview_report", dict(payload, venue="missing"))
            assert invalid.isError
            print("MCP handshake, tool discovery, three venue scopes, unchanged queue and invalid venue passed.")


if __name__ == "__main__":
    asyncio.run(main())
