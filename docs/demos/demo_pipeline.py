import asyncio
from researchos_sdk.context import PluginContext

async def run_demo():
    print("Welcome to the ResearchOS Demo Pipeline!")
    print("1. Parsing PDFs...")
    await asyncio.sleep(1)
    print("2. Extracting Entities & Evidence...")
    await asyncio.sleep(1)
    print("3. Building Knowledge Graph...")
    await asyncio.sleep(1)
    print("4. Identifying Gaps & Contradictions...")
    await asyncio.sleep(1)
    print("5. Generating Review...")
    
    print("\n--- DEMO COMPLETE ---")
    print("Check the web dashboard for the final review artifact.")

if __name__ == "__main__":
    asyncio.run(run_demo())
