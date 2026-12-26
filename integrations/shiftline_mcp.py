"""Opt-in stdio MCP interface. No HTTP listener and no ticket mutation tools."""
import json
import os
from pathlib import Path
import subprocess
from typing import Literal

from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

api = FastMCP("Shiftline")
read_only = ToolAnnotations(readOnlyHint=True, destructiveHint=False, openWorldHint=False)
Venue = Literal["dub", "cor", "gal"]
Asset = Literal["K-04", "K-06", "D-07", "AP-3", "P-02", "F-01", "NONE"]


def query(tool: str, inputs: dict) -> dict:
    # The Node reader uses the same model and rules as the UI. Only fixed arguments reach the process.
    env = {"PATH": os.environ.get("PATH", "")}
    for key in ("SystemRoot", "SHIFT_DB"):
        if key in os.environ:
            env[key] = os.environ[key]
    result = subprocess.run(
        ["node", str(Path(__file__).with_name("read.mjs"))],
        input=json.dumps({"tool": tool, "input": inputs}),
        capture_output=True,
        text=True,
        timeout=5,
        env=env,
        check=False,
    )
    if result.returncode:
        raise ValueError("Invalid report or unavailable workspace. Check the inputs and local data source.")
    return json.loads(result.stdout)


@api.tool(annotations=read_only)
def preview_report(venue: Venue, asset: Asset, note: str) -> dict:
    """Score a synthetic report and check for eligible matches. No ticket is created or linked."""
    if not 5 <= len(note.strip()) <= 480:
        raise ValueError("Use 5 to 480 characters.")
    return query("preview_report", {"venue": venue, "asset": asset, "note": note})


@api.tool(annotations=read_only)
def summarise_shift(venue: Venue) -> dict:
    """List the active ticket IDs, priorities and review counts for dub, cor or gal. Excludes notes."""
    return query("summarise_shift", {"venue": venue})


if __name__ == "__main__":
    api.run(transport="stdio")
