/**
 * React Email template for automated replies to the user.
 * All copy is passed in already translated so the template stays locale-agnostic.
 */
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components";

interface AutoReplyProps {
  locale: string;
  message: string;
  copy: {
    preview: string;
    heading: string;
    greeting: string;
    body: string;
    categoryLabel: string;
    category: string;
    yourMessage: string;
    noReplyNotice: string;
  };
}

/**
 * Renders the HTML email sent to the user as confirmation of their inquiry.
 */
export default function AutoReply({ locale, message, copy }: AutoReplyProps) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{copy.preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={brandBar}>
            <Text style={logo}>
              <span style={logoBracket}>&lt;</span>MyLogbook<span style={logoBracket}>/&gt;</span>
            </Text>
          </Section>
          <Heading style={h1}>{copy.heading}</Heading>
          <Section style={section}>
            <Text style={text}>{copy.greeting}</Text>
            <Text style={text}>{copy.body}</Text>
            <Text style={text}>
              <strong>{copy.categoryLabel}:</strong> {copy.category}
            </Text>
            <Text style={text}>
              <strong>{copy.yourMessage}:</strong>
            </Text>
            <Text style={messageBox}>{message}</Text>
            <Text style={notice}>{copy.noReplyNotice}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const main = { backgroundColor: "#fbf9f8", fontFamily: "sans-serif" };
const container = { backgroundColor: "#ffffff", margin: "0 auto", padding: "20px 0 48px", marginBottom: "64px" };
const brandBar = { padding: "0 48px 16px", borderBottom: "2px solid #0058c3", marginBottom: "24px" };
const logo = { fontFamily: "monospace", fontSize: "22px", fontWeight: "bold", color: "#1b1c1c", margin: "0" };
const logoBracket = { color: "#0058c3" };
const h1 = { color: "#1b1c1c", fontSize: "24px", fontWeight: "bold", padding: "0 48px" };
const section = { padding: "0 48px" };
const text = { color: "#333", fontSize: "16px", lineHeight: "26px", margin: "16px 0" };
const notice = { color: "#727786", fontSize: "13px", lineHeight: "20px", margin: "24px 0 0" };
const messageBox = {
  backgroundColor: "#f5f3f3",
  borderLeft: "3px solid #0058c3",
  padding: "16px",
  borderRadius: "4px",
  marginTop: "12px",
  whiteSpace: "pre-wrap" as const
};
