import { DownloadIcon, PencilIcon } from "@navikt/aksel-icons";
import {
  Alert,
  BodyShort,
  Button,
  Detail,
  Heading,
  HStack,
  VStack,
} from "@navikt/ds-react";
import { Link } from "@tanstack/react-router";

import { hentInntektsmeldingPdfUrl } from "~/api/queries";
import { AgiSkjemaoppsummering } from "~/features/arbeidsgiverinitiert/AgiSkjemaoppsummering.tsx";
import { useAgiSkjema } from "~/features/arbeidsgiverinitiert/AgiSkjemaState.tsx";
import { getAgiOpplysninger } from "~/features/arbeidsgiverinitiert/getAgiOpplysninger.tsx";
import { formatDatoTidKort } from "~/utils.ts";

export const VisAgiInntektsmelding = () => {
  const opplysninger = getAgiOpplysninger();
  const { gyldigAgiSkjemaState } = useAgiSkjema();

  if (
    !gyldigAgiSkjemaState?.opprettetTidspunkt ||
    !gyldigAgiSkjemaState.inntektsmeldingUuid
  ) {
    throw new Error("Ugyldig skjematilstand på visning av AGI inntektsmelding");
  }

  const endreKnapp = (
    <Button
      as={Link}
      className="w-fit"
      disabled={opplysninger.forespørselStatus === "UTGÅTT"}
      icon={<PencilIcon aria-hidden />}
      search
      to="../dine-opplysninger"
      variant="secondary"
    >
      Endre
    </Button>
  );

  return (
    <section className="mt-4">
      <VStack className="bg-ax-bg-default px-5 py-6 rounded-md" gap="space-24">
        <HStack gap="space-8" justify="space-between">
          <VStack>
            <Heading level="1" size="medium">
              Innsendt inntektsmelding
            </Heading>
            <Detail uppercase>
              sendt inn{" "}
              {formatDatoTidKort(
                new Date(gyldigAgiSkjemaState.opprettetTidspunkt),
              )}
            </Detail>
          </VStack>
          {endreKnapp}
        </HStack>
        {gyldigAgiSkjemaState.status === "VENTER_VURDERING" && (
          <Alert variant="info">
            <BodyShort>
              Inntekten i denne inntektsmeldingen er ikke kontrollert mot
              A-ordningen ennå på grunn av tekniske problemer. Vi kontrollerer
              den automatisk så snart det er mulig. Hvis vi trenger mer
              informasjon, får dere nytt varsel.
            </BodyShort>
          </Alert>
        )}
        {opplysninger.forespørselStatus === "UTGÅTT" && (
          <Alert className="my-4" variant="warning">
            <BodyShort>
              Du kan ikke endre inntektsmeldingen når oppgaven den er knyttet
              til er utgått. Det kan skje når søkeren trekker søknaden sin etter
              man har sendt inn en inntektsmelding for den søknaden.
            </BodyShort>
          </Alert>
        )}
        <AgiSkjemaoppsummering
          opplysninger={opplysninger}
          skjemaState={gyldigAgiSkjemaState}
        />
        <HStack gap="space-16" justify="space-between">
          <HStack gap="space-16">
            {endreKnapp}

            <Button as="a" href="/min-side-arbeidsgiver" variant="tertiary">
              Lukk
            </Button>
          </HStack>
          <Button
            as="a"
            download={`inntektsmelding-${gyldigAgiSkjemaState.inntektsmeldingUuid}.pdf`}
            href={hentInntektsmeldingPdfUrl(
              gyldigAgiSkjemaState.inntektsmeldingUuid,
            )}
            icon={<DownloadIcon aria-hidden />}
            variant="tertiary"
          >
            Last ned inntektsmeldingen
          </Button>
        </HStack>
      </VStack>
    </section>
  );
};
