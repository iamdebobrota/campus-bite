from typing import Optional

from pydantic import BaseModel, Field, HttpUrl, field_validator


def _require_https(url: Optional[HttpUrl]) -> Optional[HttpUrl]:
    if url is not None and url.scheme != "https":
        raise ValueError("Image URL must use https")
    return url


class MenuItemResponse(BaseModel):
    id: int
    restaurant_id: int
    name: str
    description: Optional[str] = None
    price_inr: int
    is_available: bool
    image_url: Optional[str] = None

    model_config = {"from_attributes": True}


class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=1024)
    price_inr: int = Field(gt=0)
    is_available: bool = True
    image_url: Optional[HttpUrl] = None

    _https = field_validator("image_url")(_require_https)


class MenuItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=1024)
    price_inr: Optional[int] = Field(default=None, gt=0)
    is_available: Optional[bool] = None
    image_url: Optional[HttpUrl] = None

    _https = field_validator("image_url")(_require_https)


class RestaurantResponse(BaseModel):
    id: int
    name: str
    address_text: str
    is_active: bool
    owner_user_id: int

    model_config = {"from_attributes": True}
