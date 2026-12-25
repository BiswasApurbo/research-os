import { ButtonLink, Empty } from "@/components/ui";

export default function NotFound() {
  return <Empty title="This page does not exist" action={<ButtonLink href="/">Go to the dashboard</ButtonLink>}>The address may be mistyped, or the page may have moved.</Empty>;
}
