import { TAILSCALE_TAG } from "@/config";
import * as oci from "@pulumi/oci";
import * as tailscale from "@pulumi/tailscale";

type SetUpNetworkArgs = {
  compartment: oci.identity.Compartment;
};

export function setUpNetwork({ compartment }: SetUpNetworkArgs) {
  const ociService = oci.core
    .getServicesOutput({
      filters: [
        {
          name: "name",
          regex: true,
          values: ["All .* Services In Oracle Services Network"],
        },
      ],
    })
    .services.apply(([service]) => {
      if (!service) throw new Error("OCI service is required");
      return service;
    });
  const publicIp = new oci.core.PublicIp(
    "ip-public",
    {
      compartmentId: compartment.id,
      displayName: "ip-public",
      lifetime: "RESERVED",
    },
    {
      aliases: [{ name: "main" }],
      ignoreChanges: ["privateIpId"],
      protect: true,
    },
  );
  const vcn = new oci.core.Vcn(
    "network",
    {
      cidrBlocks: ["10.0.0.0/16"],
      compartmentId: compartment.id,
      displayName: "network",
      dnsLabel: "network",
    },
    { aliases: [{ name: "main" }] },
  );

  const internetGateway = new oci.core.InternetGateway(
    "gateway-internet",
    {
      compartmentId: compartment.id,
      displayName: "gateway-internet",
      vcnId: vcn.id,
    },
    { aliases: [{ name: "main" }] },
  );
  const instanceFirewall = new oci.core.NetworkSecurityGroup(
    "firewall-instance",
    {
      compartmentId: compartment.id,
      displayName: "firewall-instance",
      vcnId: vcn.id,
    },
    { aliases: [{ name: "main" }] },
  );
  const natGateway = new oci.core.NatGateway(
    "gateway-nat",
    {
      compartmentId: compartment.id,
      displayName: "gateway-nat",
      vcnId: vcn.id,
    },
    { aliases: [{ name: "main" }] },
  );
  const serviceGateway = new oci.core.ServiceGateway(
    "gateway-service",
    {
      compartmentId: compartment.id,
      displayName: "gateway-service",
      services: ociService.apply(({ id }) => [{ serviceId: id }]),
      vcnId: vcn.id,
    },
    { aliases: [{ name: "main" }] },
  );

  const privateRouteTable = new oci.core.RouteTable(
    "route-table-private",
    {
      compartmentId: compartment.id,
      displayName: "route-table-private",
      routeRules: [
        {
          destination: "0.0.0.0/0",
          destinationType: "CIDR_BLOCK",
          networkEntityId: natGateway.id,
          routeType: "STATIC",
        },
        {
          destination: ociService.apply(({ cidrBlock }) => cidrBlock),
          destinationType: "SERVICE_CIDR_BLOCK",
          networkEntityId: serviceGateway.id,
          routeType: "STATIC",
        },
      ],
      vcnId: vcn.id,
    },
    { aliases: [{ name: "private" }] },
  );
  const publicRouteTable = new oci.core.RouteTable(
    "route-table-public",
    {
      compartmentId: compartment.id,
      displayName: "route-table-public",
      routeRules: [
        {
          destination: "0.0.0.0/0",
          destinationType: "CIDR_BLOCK",
          networkEntityId: internetGateway.id,
          routeType: "STATIC",
        },
      ],
      vcnId: vcn.id,
    },
    { aliases: [{ name: "public" }] },
  );

  const privateSubnet = new oci.core.Subnet(
    "subnet-private",
    {
      cidrBlock: "10.0.10.0/24",
      compartmentId: compartment.id,
      displayName: "subnet-private",
      dnsLabel: "private",
      prohibitPublicIpOnVnic: true,
      routeTableId: privateRouteTable.id,
      vcnId: vcn.id,
    },
    { aliases: [{ name: "private" }] },
  );
  const publicSubnet = new oci.core.Subnet(
    "subnet-public",
    {
      cidrBlock: "10.0.1.0/24",
      compartmentId: compartment.id,
      displayName: "subnet-public",
      dnsLabel: "public",
      prohibitPublicIpOnVnic: false,
      routeTableId: publicRouteTable.id,
      vcnId: vcn.id,
    },
    { aliases: [{ name: "public" }] },
  );

  const acl = new tailscale.Acl(
    "acl",
    {
      acl: privateSubnet.cidrBlock.apply((cidr) =>
        JSON.stringify({
          acls: [{ action: "accept", dst: ["*:*"], src: ["*"] }],
          autoApprovers: { routes: { [cidr]: [TAILSCALE_TAG] } },
          ssh: [
            {
              action: "accept",
              dst: ["autogroup:self", TAILSCALE_TAG],
              src: ["autogroup:member"],
              users: ["autogroup:nonroot"],
            },
            {
              action: "accept",
              dst: [TAILSCALE_TAG],
              src: [TAILSCALE_TAG],
              users: ["autogroup:nonroot"],
            },
          ],
          tagOwners: { [TAILSCALE_TAG]: ["autogroup:member"] },
        }),
      ),
    },
    { aliases: [{ name: "main" }] },
  );

  return {
    acl,
    internetGateway,
    instanceFirewall,
    natGateway,
    privateRouteTable,
    privateSubnet,
    publicIp,
    publicRouteTable,
    publicSubnet,
    serviceGateway,
    vcn,
  };
}
