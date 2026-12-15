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
import { getRouteApi, Link } from "@tanstack/react-router";
import { useEffect } from "react";

import {
  hentInntektsmeldingPdfUrl,
  mapInntektsmeldingResponseTilValidState,
} from "~/api/queries";
import {
  InntektsmeldingSkjemaState,
  useInntektsmeldingSkjema,
} from "~/features/inntektsmelding/InntektsmeldingSkjemaState.tsx";
import { finnSenesteInntektsmelding, formatDatoTidKort } from "~/utils.ts";

import { Skjemaoppsummering } from "./Skjemaoppsummering";

const route = getRouteApi("/$id");

export const VisInntektsmelding = () => {
  const { opplysninger, eksisterendeInntektsmeldinger } = route.useLoaderData();
  const { setInntektsmeldingSkjemaState } = useInntektsmeldingSkjema();

  const sisteInntektsmelding = finnSenesteInntektsmelding(
    eksisterendeInntektsmeldinger,
  );

  // Sett IM i skjemaStaten hvis den finnes
  useEffect(() => {
    if (!sisteInntektsmelding) {
      return;
    }

    const state: InntektsmeldingSkjemaState =
      mapInntektsmeldingResponseTilValidState(sisteInntektsmelding);

    if (sisteInntektsmelding.startdato !== opplysninger.førsteUttaksdato) {
      state.skalRefunderes = undefined;
      state.refusjon = [];
      state.misterNaturalytelser = undefined;
      state.bortfaltNaturalytelsePerioder = [];
    }

    const forrigeInntektsmeldingHarIkkeEndretInntekt =
      sisteInntektsmelding.endringAvInntektÅrsaker.length === 0;
    const rapportertLønn = opplysninger.inntektsopplysninger.gjennomsnittLønn;
    if (forrigeInntektsmeldingHarIkkeEndretInntekt && rapportertLønn) {
      setInntektsmeldingSkjemaState({ ...state, inntekt: rapportertLønn });
      return;
    }

    setInntektsmeldingSkjemaState(state);
  }, [
    opplysninger.førsteUttaksdato,
    opplysninger.inntektsopplysninger.gjennomsnittLønn,
    setInntektsmeldingSkjemaState,
    sisteInntektsmelding,
  ]);

  if (!sisteInntektsmelding) {
    return null;
  }

  const endreKnapp = (
    <Button
      as={Link}
      className="w-fit"
      disabled={opplysninger.forespørselStatus === "UTGÅTT"}
      icon={<PencilIcon aria-hidden />}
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
                new Date(sisteInntektsmelding.opprettetTidspunkt),
              )}
            </Detail>
          </VStack>
          {endreKnapp}
        </HStack>
        {sisteInntektsmelding.status === "VENTER_VURDERING" && (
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
        <Skjemaoppsummering
          opplysninger={opplysninger}
          sisteInntektsmelding={sisteInntektsmelding}
          skjemaState={mapInntektsmeldingResponseTilValidState(
            sisteInntektsmelding,
          )}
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
            download={`inntektsmelding-${sisteInntektsmelding.inntektsmeldingUuid}.pdf`}
            href={hentInntektsmeldingPdfUrl(
              sisteInntektsmelding.inntektsmeldingUuid,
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
