import os

def get_llm(provider: str = "local"):
    """
    Returns the appropriate LLM instance based on the provided string.
    """
    provider = provider.lower()
    
    if provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(model="gpt-4o-mini", temperature=0)
    elif provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(model="gemini-1.5-flash", temperature=0)
    else:
        # Default to local via Ollama
        from langchain_ollama import ChatOllama
        return ChatOllama(model="gemma3:4b", temperature=0)
