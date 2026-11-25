"""
ParkSMART - Realtime Module Package (M2 Ownership)
"""

from app.modules.realtime.hub import (
    BUFFER_SIZE,
    LISTEN_CHANNEL,
    Hub,
    HubEvent,
    Subscription,
    channel_allowed,
    get_hub,
)
from app.modules.realtime.router import (
    HEARTBEAT_S,
    QUEUE_MAX,
    extract_bearer_token,
    format_sse,
    router,
    stream_generator,
)
from app.modules.realtime.service import (
    AccountPending,
    CurrentUser,
    RealtimeError,
    TokenExpired,
    TokenInvalid,
    Unauthorized,
    authenticate_stream,
    channels_for_user,
    decode_access_token,
    make_event,
    notify_event,
    publish_events,
)

__all__ = [
    # Hub
    "Hub",
    "HubEvent",
    "Subscription",
    "channel_allowed",
    "get_hub",
    "BUFFER_SIZE",
    "LISTEN_CHANNEL",
    # Service & Errors
    "CurrentUser",
    "RealtimeError",
    "Unauthorized",
    "TokenExpired",
    "TokenInvalid",
    "AccountPending",
    "decode_access_token",
    "authenticate_stream",
    "channels_for_user",
    "make_event",
    "notify_event",
    "publish_events",
    # Router
    "router",
    "stream_generator",
    "format_sse",
    "extract_bearer_token",
    "HEARTBEAT_S",
    "QUEUE_MAX",
]
