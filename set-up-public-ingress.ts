import { DOMAIN_NAME } from "@/config";
import * as cloudflare from "@pulumi/cloudflare";
import * as oci from "@pulumi/oci";

type SetUpPublicIngressArgs = {
  compartment: oci.identity.Compartment;
  instance: oci.core.Instance;
  instanceFirewall: oci.core.NetworkSecurityGroup;
  publicIp: oci.core.PublicIp;
  publicSubnet: oci.core.Subnet;
  vcn: oci.core.Vcn;
};

export function setUpPublicIngress({
  compartment,
  instance,
  instanceFirewall,
  publicIp,
  publicSubnet,
  vcn,
}: SetUpPublicIngressArgs) {
  const cloudflareAccount = {
    id: cloudflare.getZoneOutput({ filter: { name: DOMAIN_NAME } }).account.id,
  };
  const cloudflareIpv4Cidrs = cloudflare
    .getIpRanges()
    .then(({ ipv4Cidrs }) => ipv4Cidrs);
  const loadBalancerFirewall = new oci.core.NetworkSecurityGroup(
    "firewall-load-balancer",
    {
      compartmentId: compartment.id,
      displayName: "firewall-load-balancer",
      vcnId: vcn.id,
    },
    { aliases: [{ name: "load-balancer" }] },
  );

  const httpsLoadBalancerFromCloudflareRules = cloudflareIpv4Cidrs.then(
    (cidrs) =>
      Array.from(new Set(cidrs))
        .sort()
        .map(
          (cidr) =>
            new oci.core.NetworkSecurityGroupSecurityRule(
              `https-load-balancer-from-cloudflare-${cidr}`,
              {
                direction: "INGRESS",
                networkSecurityGroupId: loadBalancerFirewall.id,
                protocol: "6",
                source: cidr,
                sourceType: "CIDR_BLOCK",
                tcpOptions: { destinationPortRange: { max: 443, min: 443 } },
              },
            ),
        ),
  );
  const httpsInstanceFromLoadBalancerRule =
    new oci.core.NetworkSecurityGroupSecurityRule(
      "https-instance-from-load-balancer",
      {
        direction: "INGRESS",
        networkSecurityGroupId: instanceFirewall.id,
        protocol: "6",
        source: loadBalancerFirewall.id,
        sourceType: "NETWORK_SECURITY_GROUP",
        tcpOptions: { destinationPortRange: { max: 443, min: 443 } },
      },
      { aliases: [{ name: "https-main-from-load-balancer" }] },
    );
  const loadBalancer = new oci.networkloadbalancer.NetworkLoadBalancer(
    "load-balancer",
    {
      compartmentId: compartment.id,
      displayName: "load-balancer",
      isPrivate: false,
      networkSecurityGroupIds: [loadBalancerFirewall.id],
      reservedIps: [{ id: publicIp.id }],
      subnetId: publicSubnet.id,
    },
    { aliases: [{ name: "main" }], deleteBeforeReplace: true },
  );
  const zone = new cloudflare.Zone(
    "zone",
    { account: cloudflareAccount, name: DOMAIN_NAME },
    { aliases: [{ name: "main" }], protect: true },
  );

  const apiDevRecord = new cloudflare.DnsRecord("api-dev", {
    content: publicIp.ipAddress,
    name: `api-dev.${DOMAIN_NAME}`,
    proxied: true,
    ttl: 1,
    type: "A",
    zoneId: zone.id,
  });
  const apiRecord = new cloudflare.DnsRecord(
    "api",
    {
      content: publicIp.ipAddress,
      name: `api.${DOMAIN_NAME}`,
      proxied: true,
      ttl: 1,
      type: "A",
      zoneId: zone.id,
    },
    { aliases: [{ name: "api-main" }] },
  );
  const httpsBackendSet = new oci.networkloadbalancer.BackendSet("https", {
    healthChecker: { protocol: "TCP" },
    isPreserveSource: false,
    name: "https",
    networkLoadBalancerId: loadBalancer.id,
    policy: "FIVE_TUPLE",
  });
  const secureMode = new cloudflare.ZoneSetting("secure-mode", {
    settingId: "always_use_https",
    value: "on",
    zoneId: zone.id,
  });
  const securityLevel = new cloudflare.ZoneSetting("security-level", {
    settingId: "security_level",
    value: "medium",
    zoneId: zone.id,
  });
  const sslMode = new cloudflare.ZoneSetting("ssl-mode", {
    settingId: "ssl",
    value: "full",
    zoneId: zone.id,
  });
  const tlsVersion = new cloudflare.ZoneSetting("tls-version", {
    settingId: "min_tls_version",
    value: "1.2",
    zoneId: zone.id,
  });
  const websocket = new cloudflare.ZoneSetting("websocket", {
    settingId: "websockets",
    value: "on",
    zoneId: zone.id,
  });

  const httpsBackend = new oci.networkloadbalancer.Backend("https", {
    backendSetName: httpsBackendSet.name,
    networkLoadBalancerId: loadBalancer.id,
    port: 443,
    targetId: instance.id,
  });
  const httpsListener = new oci.networkloadbalancer.Listener("https", {
    defaultBackendSetName: httpsBackendSet.name,
    name: "https",
    networkLoadBalancerId: loadBalancer.id,
    port: 443,
    protocol: "TCP",
  });

  return {
    apiDevRecord,
    apiRecord,
    httpsBackend,
    httpsBackendSet,
    httpsListener,
    httpsLoadBalancerFromCloudflareRules,
    httpsInstanceFromLoadBalancerRule,
    loadBalancer,
    loadBalancerFirewall,
    secureMode,
    securityLevel,
    sslMode,
    tlsVersion,
    websocket,
    zone,
  };
}
