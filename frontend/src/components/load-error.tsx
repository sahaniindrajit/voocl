import { Row } from "@/components/page";

/** Says that the content of a page couldn't be loaded. */
export function LoadError({ message }: { message: string }) {
  return (
    <Row>
      <p role="alert" className="text-live">
        {message}
      </p>
    </Row>
  );
}
