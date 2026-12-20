import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import RequireAuth from "./RequireAuth";

// Só administradores. Quem não é admin volta para a página inicial
// (o servidor também recusa com 403, isto aqui só poupa a tela vazia).
export default function RequireAdmin({ children }) {
  const { usuario } = useAuth();
  return (
    <RequireAuth>{usuario?.papel === "admin" ? children : <Navigate to="/" replace />}</RequireAuth>
  );
}
