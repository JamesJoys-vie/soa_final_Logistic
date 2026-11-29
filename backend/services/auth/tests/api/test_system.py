def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "service": "auth"}


def test_metrics_exposed_and_hidden_from_openapi(client):
    assert client.get("/metrics").status_code == 200
    assert "/metrics" not in client.get("/openapi.json").json()["paths"]


def test_unknown_route_uses_the_error_shape(client):
    response = client.get("/nope")

    assert response.status_code == 404
    assert set(response.json()) == {"code", "message", "details"}


def test_openapi_lists_400_not_422(client):
    login = client.get("/openapi.json").json()["paths"]["/auth/login"]["post"]["responses"]

    assert "422" not in login
    assert {"200", "400", "401"} <= set(login)
