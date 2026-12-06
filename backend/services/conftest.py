import sys
import pytest

@pytest.fixture(autouse=True)
def clean_sys_modules():
    yield
    # Unload app.* modules so one service's tests don't leak into another's
    to_delete = [mod for mod in sys.modules if mod == "app" or mod.startswith("app.")]
    for mod in to_delete:
        del sys.modules[mod]
