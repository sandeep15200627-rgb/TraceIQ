import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.limits import enforce_rate_limit
from app.database.session import get_db
from app.models.user import User
from app.schemas.intelligence import (
    AnalysisResponse,
    AnalysisResult,
    AnalyzeRequest,
    DashboardResponse,
    GraphResponse,
    RecommendationResponse,
    RecommendationUpdate,
)
from app.services.intelligence import (
    analyze_submission,
    build_dashboard,
    build_knowledge_graph,
    get_analysis_history,
    get_mistake_history,
    get_recommendation_list,
    refresh_recommendations,
    set_recommendation_status,
)
from app.services.practice import require_session

router = APIRouter(tags=["learning intelligence"])


@router.post("/sessions/{session_id}/analyze", response_model=AnalysisResponse, status_code=201)
async def analyze_session(
    session_id: uuid.UUID,
    payload: AnalyzeRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    enforce_rate_limit(request, "analyze", maximum=15, window_seconds=3600)
    session = require_session(db, user.id, session_id)
    analysis, matches = await analyze_submission(
        db, user, session, payload.submission_id, payload.use_ai
    )
    return AnalysisResponse(
        id=analysis.id,
        provider=analysis.provider,
        model=analysis.model,
        result=AnalysisResult.model_validate(analysis.result),
        provider_error=analysis.provider_error,
        created_at=analysis.created_at,
        historical_matches=matches,
    )


@router.get("/sessions/{session_id}/analyses", response_model=list[AnalysisResponse])
def analysis_history(
    session_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_session(db, user.id, session_id)
    return get_analysis_history(db, user, session)


@router.get("/mistakes")
def mistake_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_mistake_history(db, user)


@router.get("/recommendations", response_model=list[RecommendationResponse])
def list_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_recommendation_list(db, user)


@router.post("/recommendations/refresh", response_model=list[RecommendationResponse])
def refresh_recommendation_list(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return refresh_recommendations(db, user)


@router.patch("/recommendations/{recommendation_id}", response_model=RecommendationResponse)
def update_recommendation(
    recommendation_id: uuid.UUID,
    payload: RecommendationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return set_recommendation_status(db, user, recommendation_id, payload.status)


@router.get("/analytics/dashboard", response_model=DashboardResponse)
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_dashboard(db, user)


@router.get("/graph", response_model=GraphResponse)
def knowledge_graph(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_knowledge_graph(db, user)
