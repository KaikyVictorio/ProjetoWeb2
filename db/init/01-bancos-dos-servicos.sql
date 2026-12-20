-- Um banco por microsserviço (o banco "estante" do server é criado pela imagem).
-- Só roda na primeira vez que o volume dbdata é criado.
-- Para um volume já existente: docker compose exec db psql -U estante -c "CREATE DATABASE social" (e o mesmo para favoritos e wishlist).
CREATE DATABASE social;
CREATE DATABASE favoritos;
CREATE DATABASE wishlist;
