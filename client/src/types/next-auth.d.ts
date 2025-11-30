import NextAuth, { DefaultSession } from "next-auth";

declare module "next-auth" {
    interface Session {
        user: {
            id: string;
            display_name?: string;
            is_anonymous?: boolean;
        } & DefaultSession["user"];
    }

    interface User {
        id: string;
        display_name?: string;
        is_anonymous?: boolean;
    }
}
