"""
Stub backend for Autocentro Nasser.
This project uses Firebase Firestore directly from the frontend,
so this backend only exposes a health endpoint to satisfy supervisor.
"""
from fastapi import FastAPI

app = FastAPI(title="Autocentro Nasser Backend Stub")


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "autocentro-nasser-stub"}


@app.get("/api/")
def root():
    return {
        "message": "Autocentro Nasser uses Firebase Firestore. Backend is a stub."
    }
