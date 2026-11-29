from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app.database import get_session
from app.db.crud import custom_pages
from app.db.schemas.custom_pages import CustomPageCreate, CustomPageRead, CustomPageSummary, CustomPageWrite

router = APIRouter(prefix="/custom-pages", tags=["custom pages"])


@router.get("/", response_model=list[CustomPageSummary])
def list_pages(session: Session = Depends(get_session)):
    return custom_pages.list_pages(session)


@router.post("/", response_model=CustomPageRead, status_code=status.HTTP_201_CREATED)
def create_page(payload: CustomPageCreate, session: Session = Depends(get_session)):
    return custom_pages.create_page(session, payload)


@router.get("/{page_id}", response_model=CustomPageRead)
def get_page(page_id: int, session: Session = Depends(get_session)):
    return custom_pages.get_page(session, page_id)


@router.put("/{page_id}", response_model=CustomPageRead)
def update_page(page_id: int, payload: CustomPageWrite, session: Session = Depends(get_session)):
    return custom_pages.update_page(session, page_id, payload)
