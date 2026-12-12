"use client";

import { login, signup } from "./actions";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@mattofficial/veloce-ui";
import { GoogleAuthButton } from "@/components/google-auth-button";
import { brand } from "@/content/en/brand";
import { ui } from "@/content/en/ui";

export function LoginClient({
  message,
  defaultTab = "login",
}: {
  message?: string;
  defaultTab?: string;
}) {
  return (
    <div className="mx-auto flex min-h-screen w-full flex-col justify-center gap-4 px-6 py-10 sm:max-w-md">
      <Card className="w-full">
        <Tabs defaultValue={defaultTab} className="w-full">
          <CardHeader>
            <CardTitle className="text-center text-2xl font-heading">
              {brand.app.fullName}
            </CardTitle>
            <CardDescription className="text-center">
              {ui.auth.signInDescription}
            </CardDescription>
            <TabsList className="mt-4 grid w-full grid-cols-2">
              <TabsTrigger value="login">{ui.auth.tabs.signIn}</TabsTrigger>
              <TabsTrigger value="signup">{ui.auth.tabs.signUp}</TabsTrigger>
            </TabsList>
          </CardHeader>

          <TabsContent value="login" className="m-0">
            <form className="flex w-full flex-1 flex-col justify-center gap-2 text-foreground">
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-login">{ui.auth.fields.email}</Label>
                  <Input
                    name="email"
                    id="email-login"
                    placeholder={ui.auth.fields.emailPlaceholder}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-login">
                    {ui.auth.fields.password}
                  </Label>
                  <Input
                    type="password"
                    name="password"
                    id="password-login"
                    placeholder={ui.auth.fields.passwordPlaceholder}
                    required
                  />
                </div>
              </CardContent>
              <CardFooter className="flex flex-col gap-2 pt-4">
                <Button formAction={login} className="w-full font-heading">
                  {ui.auth.buttons.signIn}
                </Button>
                <div className="relative w-full py-4 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t-2 border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-secondary-background px-2 font-heading text-muted-foreground">
                      {ui.auth.dividers.signIn}
                    </span>
                  </div>
                </div>
                <GoogleAuthButton text={ui.auth.buttons.signInWithGoogle} />
                {message && (
                  <p className="mt-4 w-full rounded-base border-2 border-border bg-destructive/15 p-3 text-center text-sm font-heading text-destructive">
                    {message}
                  </p>
                )}
              </CardFooter>
            </form>
          </TabsContent>

          <TabsContent value="signup" className="m-0">
            <form className="flex w-full flex-1 flex-col justify-center gap-2 text-foreground">
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-signup">{ui.auth.fields.email}</Label>
                  <Input
                    name="email"
                    id="email-signup"
                    placeholder={ui.auth.fields.emailPlaceholder}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-signup">
                    {ui.auth.fields.password}
                  </Label>
                  <Input
                    type="password"
                    name="password"
                    id="password-signup"
                    placeholder={ui.auth.fields.passwordPlaceholder}
                    required
                  />
                </div>
                <div className="mt-4 text-center text-xs text-muted-foreground">
                  {ui.auth.signUpTerms}
                </div>
              </CardContent>
              <CardFooter className="flex flex-col gap-2 pt-4">
                <Button formAction={signup} className="w-full font-heading">
                  {ui.auth.buttons.signUp}
                </Button>
                <div className="relative w-full py-4 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t-2 border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-secondary-background px-2 font-heading text-muted-foreground">
                      {ui.auth.dividers.signUp}
                    </span>
                  </div>
                </div>
                <GoogleAuthButton text={ui.auth.buttons.signUpWithGoogle} />
                {message && (
                  <p className="mt-4 w-full rounded-base border-2 border-border bg-destructive/15 p-3 text-center text-sm font-heading text-destructive">
                    {message}
                  </p>
                )}
              </CardFooter>
            </form>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
