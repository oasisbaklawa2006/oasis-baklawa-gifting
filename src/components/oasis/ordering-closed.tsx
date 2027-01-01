import { Link } from "@tanstack/react-router";

import { EmptyState } from "@/components/oasis/states";
import { Button } from "@/components/ui/button";

/** Shown wherever a customer could otherwise expect to pay online. */
export function OrderingClosed() {
  return (
    <div className="mt-10">
      <EmptyState
        title="Online ordering is not open yet"
        description="Tell us what you would like and we will reply with price and availability."
        action={
          <Button asChild>
            <Link to="/contact">Send an enquiry</Link>
          </Button>
        }
      />
    </div>
  );
}
