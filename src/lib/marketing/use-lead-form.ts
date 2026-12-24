/**
 * ONE LEAD/SUBSCRIPTION PATH FOR EVERY CAPTURE SURFACE
 *
 * Newsletter, contact, corporate, wedding and rewards forms all submit through
 * this hook. Success is only reported when the server confirms the record was
 * persisted; anything else shows an honest retry state.
 */

import { useServerFn } from "@tanstack/react-start";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { leadInputProblem } from "@/lib/lead-input";
import { submitLead, type LeadResult, type LEAD_KINDS } from "@/lib/leads.functions";
import { approvedAttributionFields, readAttribution } from "./attribution";
import { leadConfirmation } from "./lead-confirmation";
import { track } from "./dispatch";
import { composeEnquiryMessage, type EnquiryDetail } from "./enquiry-message";
import type { EventName } from "./events";

type LeadKind = (typeof LEAD_KINDS)[number];

type Options = {
  kind: LeadKind;
  /** Where on the site the capture happened, e.g. "footer-newsletter". */
  source: string;
  event: EventName;
  /** Extra form fields delivered to the team as labelled lines in the message. */
  details?: EnquiryDetail[];
  successMessage: string;
  /** Shown when nothing could be stored — never a false success. */
  failureMessage: string;
};

export type LeadFormState = {
  pending: boolean;
  status: "idle" | "saved" | "error";
  statusMessage: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const str = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value.trim() : undefined;

export function useLeadForm(options: Options): LeadFormState {
  const send = useServerFn(submitLead);
  const submission = useRef<{ id: string; fingerprint: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const onSubmit = useCallback(
    (formEvent: FormEvent<HTMLFormElement>) => {
      formEvent.preventDefault();
      const form = formEvent.currentTarget;
      const data = new FormData(form);

      const message = composeEnquiryMessage(data, options.details);

      const isEnquiry = ["corporate", "wedding", "contact", "partnership"].includes(options.kind);

      const payload = {
        kind: options.kind,

        ...(str(data.get("email")) ? { email: str(data.get("email"))! } : {}),
        ...(str(data.get("phone")) ? { phone: str(data.get("phone"))! } : {}),
        ...(str(data.get("name")) ? { name: str(data.get("name"))! } : {}),
        ...(str(data.get("company")) ? { company: str(data.get("company"))! } : {}),
        ...(message ? { message } : {}),
        source: options.source,
        marketingConsent: options.kind === "newsletter",
        attribution: approvedAttributionFields(readAttribution()),
      };

      // A retry may reuse an ID only for the exact same submitted data.
      // Edited requirements are a new enquiry, never a silent discard.
      const fingerprint = JSON.stringify(payload);
      if (isEnquiry) {
        if (!submission.current || submission.current.fingerprint !== fingerprint) {
          submission.current = { id: crypto.randomUUID(), fingerprint };
        }
      }
      const request =
        isEnquiry && submission.current
          ? { ...payload, submissionId: submission.current.id }
          : payload;

      const problem = leadInputProblem(request);
      if (problem) {
        setStatus("error");
        setStatusMessage(problem);
        toast.error("Not sent", { description: problem });
        return;
      }

      setPending(true);
      void (async () => {
        let result: LeadResult;
        try {
          result = await send({ data: request });
        } catch {
          result = { status: "invalid", reason: options.failureMessage };
        }

        setPending(false);
        if (result.status === "saved") {
          const confirmation = leadConfirmation(
            options.kind,
            result.syncState,
            options.successMessage,
          );
          submission.current = null;
          setStatus("saved");
          setStatusMessage(confirmation.message);
          form.reset();
          if (confirmation.delivery === "unconfirmed") {
            toast.warning("Enquiry saved — delivery unconfirmed", {
              description: confirmation.message,
            });
          } else if (confirmation.delivery === "queued") {
            toast.message("Enquiry saved — delivery pending", {
              description: confirmation.message,
            });
          } else {
            toast.success("Thank you", { description: confirmation.message });
          }
          track({ name: options.event, params: { source: options.source } });
        } else {
          setStatus("error");
          setStatusMessage(result.reason);
          toast.error("Not sent", { description: result.reason });
        }
      })();
    },
    [options, send],
  );

  return { pending, status, statusMessage, onSubmit };
}
