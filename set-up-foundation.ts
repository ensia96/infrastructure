import { DOMAIN_NAME, EMAIL, MANAGER_PUBLIC_KEY, TENANCY_OCID } from "@/config";
import * as oci from "@pulumi/oci";

export function setUpFoundation() {
  const budget = new oci.budget.Budget(
    "budget",
    {
      amount: 1,
      compartmentId: TENANCY_OCID,
      resetPeriod: "MONTHLY",
      targets: [TENANCY_OCID],
      targetType: "COMPARTMENT",
    },
    { aliases: [{ name: "main" }] },
  );
  const compartment = new oci.identity.Compartment(
    "compartment",
    {
      compartmentId: TENANCY_OCID,
      description: "infrastructure",
      name: "infrastructure",
    },
    { aliases: [{ name: "main" }], protect: true },
  );
  const manager = new oci.identity.User(
    "user-manager",
    {
      compartmentId: TENANCY_OCID,
      description: "manage infrastructure",
      email: `manager@${DOMAIN_NAME}`,
      name: "user-manager",
    },
    { protect: true },
  );
  const managers = new oci.identity.Group(
    "group-manager",
    {
      compartmentId: TENANCY_OCID,
      description: "manage infrastructure",
      name: "group-manager",
    },
    { protect: true },
  );
  const stateBucket = new oci.objectstorage.Bucket(
    "bucket-state",
    {
      compartmentId: TENANCY_OCID,
      name: "platform-state",
      namespace: "cnm7patunz1z",
    },
    { aliases: [{ name: "state" }], protect: true },
  );

  const authToken = new oci.identity.AuthToken(
    "auth-token-application",
    {
      description: "auth-token-application",
      userId: manager.id,
    },
    { protect: true },
  );
  const apiKey = new oci.identity.ApiKey(
    "api-key-manager",
    { keyValue: MANAGER_PUBLIC_KEY, userId: manager.id },
    { protect: true },
  );
  const budgetAlert = new oci.budget.Rule(
    "alert",
    {
      budgetId: budget.id,
      recipients: EMAIL,
      threshold: 1,
      thresholdType: "PERCENTAGE",
      type: "FORECAST",
    },
    { aliases: [{ name: "main" }] },
  );
  const managerMembership = new oci.identity.UserGroupMembership(
    "membership-manager",
    { groupId: managers.id, userId: manager.id },
    { protect: true },
  );
  const managerPolicy = new oci.identity.Policy(
    "policy-manager",
    {
      compartmentId: TENANCY_OCID,
      description: "manage infrastructure",
      name: "policy-manager",
      statements: managers.name.apply((name) => [
        `Allow group ${name} to manage all-resources in tenancy`,
      ]),
    },
    { protect: true },
  );

  return {
    apiKey,
    authToken,
    budget,
    budgetAlert,
    compartment,
    manager,
    managerMembership,
    managerPolicy,
    managers,
    stateBucket,
  };
}
