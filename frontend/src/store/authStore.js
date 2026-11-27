import { create } from "zustand";
import api from "../api/axios";

export const useAuthStore = create((set) => ({

  user: null,
  loading: false,

  login: async (email, password) => {
    set({ loading: true });

    const res = await api.post("/api/auth/login", {
      email,
      password
    });

    set({
      user: res.data.user,
      loading: false
    });
  },

  fetchUser: async () => {
    try {

      const res = await api.get("/api/auth/me");

      set({
        user: res.data.user
      });

    } catch {
      set({ user: null });
    }
  },

  logout: async () => {
    await api.post("/api/auth/logout");

    set({ user: null });
  }

}));