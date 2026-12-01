import { Navigate, useParams } from "react-router-dom";
import SEO from "@/components/SEO";
import PropertyExplorer from "@/components/explorer/PropertyExplorer";
import { explorers } from "@/data/explorers";

const Explore = () => {
  const { projectId = "" } = useParams();
  const project = explorers[projectId];

  if (!project) return <Navigate to="/" replace />;

  return (
    <>
      <SEO
        path={`/explorar/${project.id}`}
        titlePt={`${project.title} — Visita Interativa | VLINGTON`}
        titleEn={`${project.title} — Interactive Tour | VLINGTON`}
        descriptionPt={`Explore ${project.title} (${project.location}) em visita interativa: exterior, pisos e interiores em 3D.`}
        descriptionEn={`Explore ${project.title} (${project.location}) in an interactive tour: exterior, floors and 3D interiors.`}
        image={project.exterior}
      />
      <PropertyExplorer project={project} />
    </>
  );
};

export default Explore;
