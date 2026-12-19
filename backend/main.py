
import os
import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Option Predictor Pro API")

origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if origins == ["*"] else origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

DHAN_CLIENT_ID = os.getenv("DHAN_CLIENT_ID")
DHAN_ACCESS_TOKEN = os.getenv("DHAN_ACCESS_TOKEN")
BASE_URL = "https://api.dhan.co/v2"


def dhan_post(endpoint, payload):
    if not DHAN_CLIENT_ID or not DHAN_ACCESS_TOKEN:
        raise HTTPException(
            status_code=503,
            detail="Dhan API credentials not configured"
        )

    headers = {
        "access-token": DHAN_ACCESS_TOKEN,
        "client-id": DHAN_CLIENT_ID,
        "Content-Type": "application/json",
        "Accept": "application/json"
    }

    try:
        response = requests.post(
            BASE_URL + endpoint,
            headers=headers,
            json=payload,
            timeout=20
        )

        if response.status_code != 200:
            raise HTTPException(
                status_code=response.status_code,
                detail=response.text
            )

        return response.json()

    except requests.RequestException as error:
        raise HTTPException(status_code=502, detail=str(error))


@app.get("/")
def home():
    return {
        "status": "running",
        "app": "Option Predictor Pro"
    }


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ltp")
def get_ltp(
    exchange_segment: str = Query(...),
    security_id: int = Query(...)
):
    return dhan_post(
        "/marketfeed/ltp",
        {exchange_segment: [security_id]}
    )


@app.get("/expirylist")
def get_expiry_list(
    underlying_scrip: int = Query(...),
    underlying_seg: str = Query(...)
):
    return dhan_post(
        "/optionchain/expirylist",
        {
            "UnderlyingScrip": underlying_scrip,
            "UnderlyingSeg": underlying_seg
        }
    )


@app.get("/optionchain")
def get_option_chain(
    underlying_scrip: int = Query(...),
    underlying_seg: str = Query(...),
    expiry: str = Query(...)
):
    return dhan_post(
        "/optionchain",
        {
            "UnderlyingScrip": underlying_scrip,
            "UnderlyingSeg": underlying_seg,
            "Expiry": expiry
        }
    )
