import {
  ArrowLeftIcon,
  ArrowsCirclepathIcon,
  PaperplaneIcon,
} from "@navikt/aksel-icons";
import { Alert, BodyLong, Button, Heading, Stack } from "@navikt/ds-react";
import { useMutation } from "@tanstack/react-query";
import {
  getRouteApi,
  Link,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import isEqual from "lodash/isEqual";

import { sendInntektsmelding } from "~/api/mutations.ts";
import { mapInntektsmeldingResponseTilValidState } from "~/api/queries.ts";
import { AGI_UREGISTRERT_RUTE_ID } from "~/features/arbeidsgiverinitiert/AgiRot.tsx";
import { Fremgangsindikator } from "~/features/inntektsmelding/Fremgangsindikator.tsx";
import {
  defaultSkjemaState,
  InntektsmeldingSkjemaStateValid,
  useInntektsmeldingSkjema,
} from "~/features/inntektsmelding/InntektsmeldingSkjemaState.tsx";
import { useDocumentTitle } from "~/features/useDocumentTitle";
import type { OpplysningerDto } from "~/types/api-models.ts";
import { SendInntektsmeldingRequestDto } from "~/types/api-models.ts";
import {
  finnSenesteInntektsmelding,
  formatStrengTilTall,
  formatYtelsesnavn,
} from "~/utils";

import { Skjemaoppsummering } from "./Skjemaoppsummering";
import { useOpplysninger } from "./useOpplysninger";

const route = getRouteApi("/$id");

export const Steg3Oppsummering = () => {
  const opplysninger = useOpplysninger();
  useDocumentTitle(
    `Oppsummering – inntektsmelding for ${formatYtelsesnavn(opplysninger.ytelse)}`,
  );
  const { id } = route.useParams();

  const {
    gyldigInntektsmeldingSkjemaState,
    inntektsmeldingSkjemaState,
    inntektsmeldingSkjemaStateError,
  } = useInntektsmeldingSkjema();

  if (!gyldigInntektsmeldingSkjemaState) {
    // På dette punktet "skal" skjemaet være gyldig med mindre noe har gått galt. Logg feilen for innsikt.
    // eslint-disable-next-line no-console
    console.error(
      "Ugyldig skjemaState på oppsummeringssiden",
      inntektsmeldingSkjemaStateError,
      inntektsmeldingSkjemaState,
    );
    return (
      <Alert className="mt-4 mx-4 ax-md:mx-0" variant="error">
        <Stack gap="space-16">
          <BodyLong>
            Noe gikk galt med utfyllingen av inntektsmeldingen din. Du må
            dessverre begynne på nytt.
          </BodyLong>
          <Button
            as={Link}
            data-color="neutral"
            size="small"
            to={`/${id}`}
            variant="secondary"
          >
            Start på nytt
          </Button>
        </Stack>
      </Alert>
    );
  }

  return (
    <section>
      <div className="bg-ax-bg-default mt-4 px-5 py-6 rounded-md flex flex-col gap-6">
        <Heading level="2" size="large">
          Oppsummering
        </Heading>
        <Fremgangsindikator aktivtSteg={3} />
        <Skjemaoppsummering
          opplysninger={opplysninger}
          skjemaState={gyldigInntektsmeldingSkjemaState}
        />
        <SendInnInntektsmelding opplysninger={opplysninger} />
      </div>
    </section>
  );
};

type SendInnInntektsmeldingProps = {
  opplysninger: OpplysningerDto;
};
function SendInnInntektsmelding({ opplysninger }: SendInnInntektsmeldingProps) {
  const navigate = useNavigate();
  const router = useRouter();
  const { id } = route.useParams();
  const { eksisterendeInntektsmeldinger } = route.useLoaderData();

  const { gyldigInntektsmeldingSkjemaState, setInntektsmeldingSkjemaState } =
    useInntektsmeldingSkjema();

  const { mutate, error, isPending } = useMutation({
    mutationFn: async (skjemaState: InntektsmeldingSkjemaStateValid) => {
      if (opplysninger.forespørselStatus === "UTGÅTT") {
        throw new Error(
          "Du kan ikke sende inn en ny inntektsmelding når oppgaven den er knyttet til er utgått.",
        );
      }
      const inntektsmeldingRequest = lagSendInntektsmeldingRequest(
        id,
        skjemaState,
        opplysninger,
      );
      const sisteInntektsmelding = finnSenesteInntektsmelding(
        eksisterendeInntektsmeldinger,
      );

      if (sisteInntektsmelding) {
        const eksisterendeInntektsmelding = lagSendInntektsmeldingRequest(
          id,
          mapInntektsmeldingResponseTilValidState(sisteInntektsmelding),
          {
            ...opplysninger,
            // Behold gammel startdato i sammenligningen, ellers kan en endret uttaksdato bli tolket som ingen endring.
            førsteUttaksdato: sisteInntektsmelding.startdato,
          },
        );
        if (isEqual(inntektsmeldingRequest, eksisterendeInntektsmelding)) {
          throw new Error(
            "Du har ikke gjort noen endringer fra forrige innsendte inntektsmelding.",
          );
        }
      }

      return sendInntektsmelding(inntektsmeldingRequest);
    },
    onSuccess: (inntektsmeldingState) => {
      setInntektsmeldingSkjemaState(inntektsmeldingState);
      navigate({
        from: "/$id/oppsummering",
        to: "../kvittering",
      });
    },
  });

  if (!gyldigInntektsmeldingSkjemaState) {
    return null;
  }

  if (error?.message === "INNTEKT_AVVIKER_FRA_AINNTEKT") {
    // Opplysningene fra A-ordningen kan være utdaterte, så brukeren må starte på nytt med nyhentede opplysninger.
    const startPåNytt = async () => {
      setInntektsmeldingSkjemaState(defaultSkjemaState);
      await router.invalidate();
      await navigate({ to: "/$id", params: { id } });
    };

    return (
      <Alert variant="error">
        <Stack gap="space-16">
          <BodyLong>
            Månedslønnen du har oppgitt er ulik gjennomsnittet av inntekten som
            er rapportert til A-ordningen for de tre siste månedene. Du må
            starte på nytt, slik at vi får hentet oppdaterte opplysninger fra
            A-ordningen. Hvis månedslønnen du oppgir fortsatt er ulik, må du
            oppgi hvorfor den er endret under «Endre månedslønn».
          </BodyLong>
          <Button
            className="w-fit"
            data-color="neutral"
            icon={<ArrowsCirclepathIcon aria-hidden />}
            onClick={startPåNytt}
            size="small"
            variant="secondary"
          >
            Start på nytt
          </Button>
        </Stack>
      </Alert>
    );
  }

  return (
    <>
      {error ? <Alert variant="error">{error.message}</Alert> : undefined}
      <div className="flex gap-4 justify-center">
        <Button
          as={Link}
          icon={<ArrowLeftIcon aria-hidden />}
          to="../inntekt-og-refusjon"
          variant="secondary"
        >
          Forrige steg
        </Button>
        <Button
          icon={<PaperplaneIcon aria-hidden />}
          iconPosition="right"
          loading={isPending}
          onClick={() => mutate(gyldigInntektsmeldingSkjemaState)}
          variant="primary"
        >
          Send inn
        </Button>
      </div>
    </>
  );
}

function lagSendInntektsmeldingRequest(
  id: string,
  skjemaState: InntektsmeldingSkjemaStateValid,
  opplysninger: OpplysningerDto,
) {
  const gjeldendeInntekt = skjemaState.korrigertInntekt ?? skjemaState.inntekt;

  let refusjon: typeof skjemaState.refusjon = [];
  if (skjemaState.skalRefunderes === "JA_LIK_REFUSJON") {
    refusjon = skjemaState.refusjon.slice(0, 1);
  } else if (skjemaState.skalRefunderes === "JA_VARIERENDE_REFUSJON") {
    refusjon = skjemaState.refusjon;
  }

  const endringAvInntektÅrsaker = skjemaState.endringAvInntektÅrsaker.map(
    (endring) => ({
      årsak: endring.årsak,
      fom: endring.fom,
      tom: endring.ignorerTom ? undefined : endring.tom,
      bleKjentFom: endring.bleKjentFom,
    }),
  );

  // Unntaket er dersom id er for agi-uregistrert. I alle andre tilfeller skal id være forespørselUuid.
  const foresporselUuid = id === AGI_UREGISTRERT_RUTE_ID ? undefined : id;
  const årsak = id === AGI_UREGISTRERT_RUTE_ID ? "UREGISTRERT" : undefined;

  return {
    foresporselUuid,
    arbeidsgiverinitiertÅrsak: årsak,
    aktorId: opplysninger.person.aktørId,
    ytelse: opplysninger.ytelse,
    arbeidsgiverIdent: opplysninger.arbeidsgiver.organisasjonNummer,
    kontaktperson: skjemaState.kontaktperson,
    startdato: opplysninger.førsteUttaksdato,
    inntekt: formatStrengTilTall(gjeldendeInntekt),
    refusjon: refusjon.map((r) => ({
      ...r,
      beløp: formatStrengTilTall(r.beløp),
    })),
    bortfaltNaturalytelsePerioder: konverterNaturalytelsePerioder(
      skjemaState.bortfaltNaturalytelsePerioder,
    ),
    endringAvInntektÅrsaker,
  } satisfies SendInntektsmeldingRequestDto;
}

function konverterNaturalytelsePerioder(
  naturalytelsePerioder: InntektsmeldingSkjemaStateValid["bortfaltNaturalytelsePerioder"],
): SendInntektsmeldingRequestDto["bortfaltNaturalytelsePerioder"] {
  return naturalytelsePerioder.map((periode) => ({
    naturalytelsetype: periode.navn,
    fom: periode.fom,
    beløp: formatStrengTilTall(periode.beløp),
    tom: periode.tom,
  }));
}
