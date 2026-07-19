import subprocess
import requests
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from llm_config import get_llm
from yfinance_tool import get_stock_info

app = FastAPI()

# Enable CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    symbol: str = "SOXL" # Default to SOXL based on UI
    provider: str = "local"

def ensure_ollama_running():
    try:
        res = requests.get("http://localhost:11434/")
        if res.status_code == 200:
            return
    except requests.exceptions.ConnectionError:
        pass
    
    # Not running, let's start it
    try:
        subprocess.Popen(["ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(3) # Wait for it to spin up
    except Exception as e:
        raise Exception(f"Ollamaを起動できませんでした。インストールされているか確認してください。詳細: {e}")

@app.get("/api/stock/{symbol}")
async def fetch_stock_data(symbol: str):
    try:
        data = get_stock_info(symbol)
        return {"status": "success", "data": data}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/api/chat")
async def chat_endpoint(request: ChatRequest):
    try:
        if request.provider == "local":
            ensure_ollama_running()

        # Initialize the selected LLM
        llm = get_llm(provider=request.provider)
        
        # In Phase 3, this will be replaced with a full LangGraph workflow.
        system_prompt = (
            f"あなたはプロの株式アナリストAIチームの代表です。"
            f"現在ユーザーが注目している銘柄は {request.symbol} です。"
        )
        
        user_message = request.messages[-1].content
        prompt = f"{system_prompt}\n\nユーザーからのメッセージ: {user_message}"
        
        response = llm.invoke(prompt)
        
        return {
            "status": "success",
            "provider": request.provider, 
            "response": response.content
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}
