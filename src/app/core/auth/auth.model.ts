
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}


export interface CurrentUser {
  username: string | null;
  isAuthenticated: boolean;
  role: string | null;
  permission: string | null;
  firstName: string | null;
  lastName: string | null;
}
