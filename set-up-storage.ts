import { TENANCY_OCID } from "@/config";
import * as oci from "@pulumi/oci";

type SetUpStorageArgs = {
  compartment: oci.identity.Compartment;
};

export function setUpStorage({ compartment }: SetUpStorageArgs) {
  const containerRepository = new oci.artifacts.ContainerRepository(
    "repository-application",
    {
      compartmentId: compartment.id,
      displayName: "repository-application",
      isPublic: true,
    },
    { aliases: [{ name: "application" }], protect: true },
  );
  const volume = new oci.core.Volume(
    "volume-database",
    {
      availabilityDomain: oci.identity
        .getAvailabilityDomainsOutput({ compartmentId: TENANCY_OCID })
        .availabilityDomains.apply((domains) => {
          const [domain] = domains;
          if (!domain) throw new Error("OCI availability domain is required");
          return domain.name;
        }),
      compartmentId: compartment.id,
      displayName: "volume-database",
      sizeInGbs: "50",
    },
    { aliases: [{ name: "main" }], deleteBeforeReplace: true, protect: true },
  );

  return { containerRepository, volume };
}
