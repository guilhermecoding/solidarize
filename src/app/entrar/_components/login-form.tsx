"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import SquareLock01Icon from "@hugeicons/core-free-icons/SquareLock01Icon";
import ViewIcon from "@hugeicons/core-free-icons/ViewIcon";
import ViewOffSlashIcon from "@hugeicons/core-free-icons/ViewOffSlashIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { LoginCircle02Icon } from "@hugeicons/core-free-icons";

import { loginAction } from "@/app/entrar/action";
import { loginEmailSchema, loginPasswordSchema } from "@/app/entrar/schema";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_POST_LOGIN_PATH,
  NEXT_QUERY_PARAM,
} from "@/lib/post-login-redirect";
import { cn } from "@/lib/utils";

function firstValidationMessage(validationErrors: unknown): string | undefined {
  if (!validationErrors || typeof validationErrors !== "object") {
    return undefined;
  }

  const record = validationErrors as Record<string, unknown>;
  const formErrors = record._errors;

  if (Array.isArray(formErrors) && typeof formErrors[0] === "string") {
    return formErrors[0];
  }

  for (const value of Object.values(record)) {
    if (!value || typeof value !== "object" || !("_errors" in value)) {
      continue;
    }

    const fieldErrors = (value as { _errors?: unknown })._errors;
    if (Array.isArray(fieldErrors) && typeof fieldErrors[0] === "string") {
      return fieldErrors[0];
    }
  }

  return undefined;
}

function getEmailError(value: string): string | null {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return "Informe o e-mail.";
  }

  if (!loginEmailSchema.safeParse(trimmed).success) {
    return "Informe um e-mail válido.";
  }

  return null;
}

function getPasswordError(value: string): string | null {
  if (value.length === 0) {
    return "Informe a senha.";
  }

  if (!loginPasswordSchema.safeParse(value).success) {
    return "A senha deve ter pelo menos 8 caracteres.";
  }

  return null;
}

export function LoginForm(props: React.ComponentProps<"form">) {
  const { bfcacheId } = useRouter();

  return <LoginFormFields key={bfcacheId} {...props} />;
}

function LoginFormFields({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [viewPassword, setViewPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const { execute, isPending, reset: resetAction } = useAction(loginAction, {
    onExecute: () => {
      setError(null);
    },
    onSuccess: ({ data }) => {
      if (!data.ok) {
        setIsRedirecting(false);
        setError(data.message);
        return;
      }

      setIsRedirecting(true);
      router.replace(data.data?.redirectTo ?? DEFAULT_POST_LOGIN_PATH);
      router.refresh();
    },
    onError: ({ error: actionError }) => {
      setIsRedirecting(false);
      setError(
        actionError.serverError
          ?? firstValidationMessage(actionError.validationErrors)
          ?? "Não foi possível entrar."
      );
    },
  });

  const resetFormState = useCallback(
    (formElement?: HTMLFormElement | null) => {
      setEmail("");
      setPassword("");
      setEmailTouched(false);
      setPasswordTouched(false);
      setSubmitAttempted(false);
      setViewPassword(false);
      setError(null);
      setIsRedirecting(false);
      resetAction();
      (formElement ?? formRef.current)?.reset();
    },
    [resetAction]
  );

  useLayoutEffect(() => {
    const formElement = formRef.current;

    return () => {
      // Next.js 16 Cache Components preserva rotas com <Activity>; limpa o estado ao ocultar ou sair da rota.
      resetFormState(formElement);
    };
  }, [resetFormState]);

  useEffect(() => {
    formRef.current?.reset();

    function handlePageShow(event: PageTransitionEvent) {
      if (!event.persisted) {
        return;
      }

      resetFormState();
    }

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [resetFormState]);

  const emailError = getEmailError(email);
  const passwordError = getPasswordError(password);
  const isFormValid = emailError === null && passwordError === null;
  const isSubmitting = isPending || isRedirecting;
  const visibleEmailError = (emailTouched || submitAttempted) ? emailError : null;
  const visiblePasswordError = (passwordTouched || submitAttempted) ? passwordError : null;

  const handleViewPassword = () => {
    setViewPassword((visible) => !visible);
  };

  const handleEmailChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;

    if (nextValue.trim() === "" && email.trim() !== "") {
      setEmailTouched(true);
    }

    setEmail(nextValue);

    if (error) {
      setError(null);
    }
  };

  const handlePasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;

    if (nextValue.length === 0 && password.length > 0) {
      setPasswordTouched(true);
    }

    setPassword(nextValue);

    if (error) {
      setError(null);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setEmailTouched(true);
    setPasswordTouched(true);

    if (!isFormValid || isSubmitting) {
      return;
    }

    const nextParam =
      new URLSearchParams(window.location.search).get(NEXT_QUERY_PARAM) ?? undefined;

    execute({
      email: email.trim(),
      password,
      next: nextParam,
    });
  };

  return (
    <form
      ref={formRef}
      noValidate
      className={cn("flex flex-col gap-6", className)}
      {...props}
      onSubmit={handleSubmit}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-young-serif">Boas-vindas!</h1>
          <p className="text-sm text-muted-foreground">Entre para fazer o bem</p>
        </div>
        <Field data-invalid={visibleEmailError !== null || undefined}>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="Email"
            autoComplete="email"
            aria-required="true"
            aria-invalid={visibleEmailError !== null || undefined}
            value={email}
            onChange={handleEmailChange}
            onBlur={() => setEmailTouched(true)}
            disabled={isSubmitting}
            startIcon={<HugeiconsIcon icon={Mail01Icon} strokeWidth={1.5} />}
          />
          <FieldError errors={visibleEmailError ? [{ message: visibleEmailError }] : undefined} />
        </Field>
        <Field data-invalid={visiblePasswordError !== null || undefined}>
          <Input
            id="password"
            name="password"
            type={viewPassword ? "text" : "password"}
            placeholder="Senha"
            autoComplete="current-password"
            aria-required="true"
            aria-invalid={visiblePasswordError !== null || undefined}
            value={password}
            onChange={handlePasswordChange}
            onBlur={() => setPasswordTouched(true)}
            disabled={isSubmitting}
            startIcon={<HugeiconsIcon icon={SquareLock01Icon} strokeWidth={1.5} />}
            endIcon={
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleViewPassword}
                aria-label={viewPassword ? "Ocultar senha" : "Mostrar senha"}
                className="cursor-pointer"
                disabled={isSubmitting}
              >
                <HugeiconsIcon
                  icon={!viewPassword ? ViewIcon : ViewOffSlashIcon}
                  strokeWidth={1.5}
                />
              </button>
            }
          />
          <FieldError errors={visiblePasswordError ? [{ message: visiblePasswordError }] : undefined} />
        </Field>
        {error ? (
          <p className="text-sm text-destructive text-center" role="alert">
            {error}
          </p>
        ) : null}
        <Field>
          <Button
            type="submit"
            disabled={!isFormValid}
            loading={isSubmitting}
            loadingText="Entrando..."
          >
            <HugeiconsIcon icon={LoginCircle02Icon} strokeWidth={2} className="size-5 scale-x-[-1]" />
            Entrar
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
