/**
 * React Email template for admin notifications.
 */
import { CONTACT_CATEGORY_LABELS, ContactFormData } from "@/libs/validations/contact";
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components";

interface AdminNotificationProps {
  name: string;
  email: string;
  category: ContactFormData["category"];
  message: string;
}

/**
 * Renders the HTML email sent to the administrator when a new inquiry is submitted.
 */
const AdminNotification = ({ name, email, category, message }: AdminNotificationProps) => {
  return (
    <Html>
      <Head />
      <Preview>New Inquiry from {name}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={brandBar}>
            <Text style={logo}>
              <span style={logoBracket}>&lt;</span>MyLogbook<span style={logoBracket}>/&gt;</span>
            </Text>
          </Section>
          <Heading style={h1}>New Contact Inquiry</Heading>
          <Section style={section}>
            <Text style={text}>
              <strong>Name:</strong> {name}
            </Text>
            <Text style={text}>
              <strong>Email:</strong> {email}
            </Text>
            <Text style={text}>
              <strong>Category:</strong> {CONTACT_CATEGORY_LABELS[category] || category}
            </Text>
            <Text style={text}>
              <strong>Message:</strong>
            </Text>
            <Text style={messageBox}>{message}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
};

// * Inline styles for email compatibility
const main = { backgroundColor: "#fbf9f8", fontFamily: "sans-serif" };
const container = { backgroundColor: "#ffffff", margin: "0 auto", padding: "20px 0 48px", marginBottom: "64px" };
const h1 = { color: "#1b1c1c", fontSize: "24px", fontWeight: "bold", padding: "0 48px" };
const brandBar = { padding: "0 48px 16px", borderBottom: "2px solid #0058c3", marginBottom: "24px" };
const logo = { fontFamily: "monospace", fontSize: "22px", fontWeight: "bold", color: "#1b1c1c", margin: "0" };
const logoBracket = { color: "#0058c3" };
const section = { padding: "0 48px" };
const text = { color: "#333", fontSize: "16px", lineHeight: "26px", margin: "0" };
const messageBox = {
  backgroundColor: "#f5f3f3",
  borderLeft: "3px solid #0058c3",
  padding: "16px",
  borderRadius: "4px",
  marginTop: "12px",
  whiteSpace: "pre-wrap" as const
};

export default AdminNotification;
