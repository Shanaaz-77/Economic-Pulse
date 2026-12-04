"""Database persistence operations for users, roles, sessions, and one-time tokens."""

from datetime import datetime, timezone
from typing import List, Optional, Tuple
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.user import (
    EmailVerificationToken,
    PasswordResetToken,
    Role,
    User,
    UserRole,
    UserSession,
)


class UserRepository:
    @staticmethod
    def get_by_id(db: Session, user_id: uuid.UUID) -> Optional[User]:
        stmt = (
            select(User)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
            .where(User.id == user_id)
        )
        return db.scalar(stmt)

    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        stmt = (
            select(User)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
            .where(User.email == email)
        )
        return db.scalar(stmt)

    @staticmethod
    def get_role_by_name(db: Session, name: str) -> Optional[Role]:
        return db.scalar(select(Role).where(Role.name == name))

    @staticmethod
    def get_all_roles(db: Session) -> List[Role]:
        return list(db.scalars(select(Role).order_by(Role.name.asc())).all())

    @staticmethod
    def ensure_role(db: Session, name: str, description: str = "") -> Role:
        role = UserRepository.get_role_by_name(db, name)
        if role is None:
            role = Role(name=name, description=description)
            db.add(role)
            db.flush()
        return role

    @staticmethod
    def create_user(
        db: Session,
        email: str,
        full_name: str,
        password_hash: str,
        email_verified: bool = False,
        status: str = "active",
    ) -> User:
        now = datetime.now(timezone.utc)
        user = User(
            email=email,
            full_name=full_name,
            password_hash=password_hash,
            status=status,
            email_verified=email_verified,
            email_verified_at=now if email_verified else None,
        )
        db.add(user)
        db.flush()
        return user

    @staticmethod
    def assign_role(
        db: Session,
        user: User,
        role: Role,
        assigned_by: Optional[uuid.UUID] = None,
    ) -> UserRole:
        existing = db.scalar(
            select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id)
        )
        if existing is not None:
            return existing
        ur = UserRole(user_id=user.id, role_id=role.id, assigned_by=assigned_by)
        db.add(ur)
        db.flush()
        return ur

    @staticmethod
    def set_user_roles(
        db: Session,
        user: User,
        roles: List[Role],
        assigned_by: Optional[uuid.UUID] = None,
    ) -> None:
        target_ids = {r.id for r in roles}
        current_links = list(db.scalars(select(UserRole).where(UserRole.user_id == user.id)).all())
        current_ids = {ur.role_id for ur in current_links}

        for ur in current_links:
            if ur.role_id not in target_ids:
                db.delete(ur)

        for role in roles:
            if role.id not in current_ids:
                db.add(UserRole(user_id=user.id, role_id=role.id, assigned_by=assigned_by))
        db.flush()

    @staticmethod
    def count_active_verified_admins(db: Session, exclude_user_id: Optional[uuid.UUID] = None) -> int:
        stmt = (
            select(func.count(func.distinct(User.id)))
            .join(UserRole, User.id == UserRole.user_id)
            .join(Role, UserRole.role_id == Role.id)
            .where(
                Role.name == "admin",
                User.status == "active",
                User.email_verified.is_(True),
            )
        )
        if exclude_user_id is not None:
            stmt = stmt.where(User.id != exclude_user_id)
        return int(db.scalar(stmt) or 0)

    @staticmethod
    def create_session(
        db: Session,
        user_id: uuid.UUID,
        token_hash: str,
        expires_at: datetime,
        ip_address: Optional[str],
        user_agent: Optional[str],
    ) -> UserSession:
        sess = UserSession(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            ip_address=ip_address,
            user_agent=user_agent[:512] if user_agent else None,
        )
        db.add(sess)
        db.flush()
        return sess

    @staticmethod
    def revoke_session(db: Session, session_obj: UserSession) -> None:
        if session_obj.revoked_at is None:
            session_obj.revoked_at = datetime.now(timezone.utc)
            db.flush()

    @staticmethod
    def revoke_all_user_sessions(
        db: Session,
        user_id: uuid.UUID,
        except_session_id: Optional[uuid.UUID] = None,
    ) -> int:
        now = datetime.now(timezone.utc)
        stmt = select(UserSession).where(
            UserSession.user_id == user_id,
            UserSession.revoked_at.is_(None),
        )
        if except_session_id is not None:
            stmt = stmt.where(UserSession.id != except_session_id)
        sessions = list(db.scalars(stmt).all())
        for s in sessions:
            s.revoked_at = now
        db.flush()
        return len(sessions)

    @staticmethod
    def list_active_sessions_for_user(db: Session, user_id: uuid.UUID) -> List[UserSession]:
        now = datetime.now(timezone.utc)
        stmt = (
            select(UserSession)
            .where(
                UserSession.user_id == user_id,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > now,
            )
            .order_by(UserSession.created_at.desc())
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def invalidate_unused_verification_tokens(db: Session, user_id: uuid.UUID) -> None:
        now = datetime.now(timezone.utc)
        tokens = list(
            db.scalars(
                select(EmailVerificationToken).where(
                    EmailVerificationToken.user_id == user_id,
                    EmailVerificationToken.used_at.is_(None),
                )
            ).all()
        )
        for tok in tokens:
            tok.used_at = now
        db.flush()

    @staticmethod
    def create_verification_token(
        db: Session, user_id: uuid.UUID, token_hash: str, expires_at: datetime
    ) -> EmailVerificationToken:
        tok = EmailVerificationToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        db.add(tok)
        db.flush()
        return tok

    @staticmethod
    def get_verification_token_by_hash(db: Session, token_hash: str) -> Optional[EmailVerificationToken]:
        return db.scalar(
            select(EmailVerificationToken).where(EmailVerificationToken.token_hash == token_hash)
        )

    @staticmethod
    def get_unused_verification_tokens(
        db: Session, user_id: Optional[uuid.UUID] = None
    ) -> List[EmailVerificationToken]:
        stmt = select(EmailVerificationToken).where(EmailVerificationToken.used_at.is_(None))
        if user_id is not None:
            stmt = stmt.where(EmailVerificationToken.user_id == user_id)
        stmt = stmt.order_by(EmailVerificationToken.created_at.desc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def invalidate_unused_reset_tokens(db: Session, user_id: uuid.UUID) -> None:
        now = datetime.now(timezone.utc)
        tokens = list(
            db.scalars(
                select(PasswordResetToken).where(
                    PasswordResetToken.user_id == user_id,
                    PasswordResetToken.used_at.is_(None),
                )
            ).all()
        )
        for tok in tokens:
            tok.used_at = now
        db.flush()

    @staticmethod
    def create_reset_token(
        db: Session, user_id: uuid.UUID, token_hash: str, expires_at: datetime
    ) -> PasswordResetToken:
        tok = PasswordResetToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        db.add(tok)
        db.flush()
        return tok

    @staticmethod
    def get_reset_token_by_hash(db: Session, token_hash: str) -> Optional[PasswordResetToken]:
        return db.scalar(
            select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
        )

    @staticmethod
    def list_users_paginated(
        db: Session,
        *,
        search: Optional[str] = None,
        status_filter: Optional[str] = None,
        role_filter: Optional[str] = None,
        verified_filter: Optional[bool] = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[User], int]:
        base = select(User).distinct()
        if role_filter:
            base = base.join(UserRole, User.id == UserRole.user_id).join(Role, UserRole.role_id == Role.id).where(
                Role.name == role_filter
            )
        if status_filter:
            base = base.where(User.status == status_filter)
        if verified_filter is not None:
            base = base.where(User.email_verified.is_(verified_filter))
        if search:
            term = f"%{search.strip()}%"
            base = base.where(or_(User.email.ilike(term), User.full_name.ilike(term)))

        total = int(db.scalar(select(func.count()).select_from(base.subquery())) or 0)

        sort_column_map = {
            "created_at": User.created_at,
            "email": User.email,
            "full_name": User.full_name,
            "last_login_at": User.last_login_at,
            "status": User.status,
        }
        col = sort_column_map.get(sort_by, User.created_at)
        order_expr = col.asc() if sort_order == "asc" else col.desc().nullslast()

        stmt = (
            base.options(selectinload(User.user_roles).selectinload(UserRole.role))
            .order_by(order_expr, User.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(db.scalars(stmt).all())
        return items, total
