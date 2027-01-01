import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { saveEnquiryDraft } from "@/lib/enquiry-draft";

/** Ends a builder: sends the selection to the enquiry form while online ordering is off. */
export function SendSelection({ draft, ready }: { draft: string; ready: boolean }) {
  const label = "Send this selection as an enquiry";
  return (
    <div className="mt-6">
      {ready ? (
        <Button asChild size="lg" className="w-full">
          <Link to="/contact" onClick={() => saveEnquiryDraft(draft)}>
            {label}
          </Link>
        </Button>
      ) : (
        <Button size="lg" className="w-full" disabled>
          {label}
        </Button>
      )}
      <p className="mt-3 text-sm text-muted-foreground" role="status">
        Online ordering is not open yet.{" "}
        {ready
          ? "Send us your selection and we will reply with availability and a quote."
          : "Choose at least one sweet to send us your selection."}
      </p>
    </div>
  );
}
