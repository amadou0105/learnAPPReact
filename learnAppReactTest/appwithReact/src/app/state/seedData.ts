import type { AppState, StudySet } from "../../domain/study/models";
import type { SupportedStudyLanguageCode } from "../../domain/study/languages";
import { createId } from "../../shared/utils/id";

function createFace(text: string, languageCode?: SupportedStudyLanguageCode) {
  return {
    text,
    languageCode
  };
}

function createSeedStudySet(): StudySet {
  const now = Date.now();

  return {
    id: createId("set"),
    title: "Bases de biologie cellulaire",
    description: "Un deck de demonstration pour tester les modes Flashcards, Learn et Test.",
    tags: ["biologie", "cellule", "demo"],
    folderIds: [],
    termLanguageCode: "fr-FR",
    definitionLanguageCode: "fr-FR",
    createdAt: now,
    updatedAt: now,
    cards: [
      {
        id: createId("card"),
        rank: 1,
        term: createFace("Mitochondrie", "fr-FR"),
        definition: createFace("Organite responsable de la production d'ATP par respiration cellulaire.", "fr-FR"),
        isStarred: true
      },
      {
        id: createId("card"),
        rank: 2,
        term: createFace("Ribosome", "fr-FR"),
        definition: createFace("Complexe moleculaire qui assemble les proteines a partir de l'ARNm.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 3,
        term: createFace("Membrane plasmique", "fr-FR"),
        definition: createFace("Barriere selective composee d'une bicouche lipidique et de proteines.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 4,
        term: createFace("Diffusion facilitee", "fr-FR"),
        definition: createFace("Transport passif utilisant une proteine canal ou transporteur.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 5,
        term: createFace("Osmose", "fr-FR"),
        definition: createFace("Passage de l'eau a travers une membrane semi-permeable vers le milieu le plus concentre.", "fr-FR"),
        isStarred: true
      },
      {
        id: createId("card"),
        rank: 6,
        term: createFace("Appareil de Golgi", "fr-FR"),
        definition: createFace("Organite qui modifie, trie et expedie les proteines.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 7,
        term: createFace("ADN", "fr-FR"),
        definition: createFace("Molecule qui stocke l'information genetique de la cellule.", "fr-FR"),
        isStarred: true
      },
      {
        id: createId("card"),
        rank: 8,
        term: createFace("ARNm", "fr-FR"),
        definition: createFace("Copie transitoire d'un gene utilisee pour guider la synthese proteique.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 9,
        term: createFace("Lysosome", "fr-FR"),
        definition: createFace("Organite contenant des enzymes de degradation des dechets cellulaires.", "fr-FR"),
        isStarred: false
      },
      {
        id: createId("card"),
        rank: 10,
        term: createFace("Homeostasie", "fr-FR"),
        definition: createFace("Capacite a maintenir un equilibre interne stable malgre les variations externes.", "fr-FR"),
        isStarred: true
      }
    ]
  };
}

export function createInitialState(): AppState {
  const seedStudySet = createSeedStudySet();
  const folderId = createId("folder");

  return {
    view: "dashboard",
    selectedSetId: seedStudySet.id,
    selectedFolderId: folderId,
    searchQuery: "",
    folders: [
      {
        id: folderId,
        name: "Sciences",
        description: "Exemples et chapitres a reviser",
        setIds: [seedStudySet.id],
        createdAt: Date.now()
      }
    ],
    studySets: [{ ...seedStudySet, folderIds: [folderId] }],
    editorState: {
      mode: "browse"
    },
    editorDraft: null,
    editorSavedDraft: null,
    progressBySet: {},
    progressByMode: {},
    history: [],
    flashcards: {
      setId: seedStudySet.id,
      currentIndex: 0,
      cardOrder: seedStudySet.cards.map((card) => card.id),
      sessionCardStatusById: {},
      flipped: false,
      showBothSides: false,
      shuffled: false,
      studyStarredOnly: false
    },
    learnSession: null,
    testSession: null
  };
}
