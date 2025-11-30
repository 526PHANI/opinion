import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";

const handler = NextAuth({
    providers: [
        GoogleProvider({
            clientId: process.env.NEXTAUTH_GOOGLE_CLIENT_ID || "",
            clientSecret: process.env.NEXTAUTH_GOOGLE_CLIENT_SECRET || "",
        }),
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                identifier: { label: "Email or Username", type: "text" },
                password: { label: "Password", type: "password" }
            },
            async authorize(credentials) {
                if (!credentials?.identifier || !credentials?.password) {
                    return null;
                }

                try {
                    const res = await fetch("http://localhost:3001/api/auth/login", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            identifier: credentials.identifier,
                            password: credentials.password
                        })
                    });

                    if (!res.ok) {
                        return null;
                    }

                    const user = await res.json();
                    return {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                        image: user.avatar_url
                    };
                } catch (error) {
                    console.error("Login error:", error);
                    return null;
                }
            }
        })
    ],
    session: {
        strategy: "jwt",
    },
    callbacks: {
        async signIn({ user, account }) {
            // For credentials provider, user is already in DB (from login endpoint)
            if (account?.provider === "credentials") {
                return true;
            }

            // For Google provider, sync to DB
            try {
                const response = await fetch('http://localhost:3001/api/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: user.email,
                        name: user.name,
                        image: user.image
                    })
                });
                const dbUser = await response.json();
                user.id = dbUser.id;
                user.display_name = dbUser.display_name;
                user.is_anonymous = dbUser.is_anonymous;
                return true;
            } catch (e) {
                console.error("Failed to sync user", e);
                return false;
            }
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.display_name = user.display_name || user.name;
                token.is_anonymous = user.is_anonymous || false;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.display_name = token.display_name as string;
                session.user.is_anonymous = token.is_anonymous as boolean;
            }
            return session;
        },
    },
    pages: {
        signIn: '/',
    }
});

export { handler as GET, handler as POST };
